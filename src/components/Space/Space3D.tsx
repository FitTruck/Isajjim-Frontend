import React, { useRef, useEffect, useMemo, useState, useCallback, forwardRef, useImperativeHandle } from 'react';
import ResizeObserverPolyfill from 'resize-observer-polyfill';
if (typeof window !== 'undefined' && !window.ResizeObserver) {
  window.ResizeObserver = ResizeObserverPolyfill;
}
import { View, TouchableOpacity, Text, StyleSheet, Platform, PanResponder } from 'react-native';
import { Canvas as WebCanvas, invalidate, useThree, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';

const Canvas: typeof WebCanvas = Platform.OS === 'web'
  ? WebCanvas
  : require('@react-three/fiber/native').Canvas;
import * as THREE from 'three';
import TruckContainer from './TruckContainer';
import FurnitureModel from './FurnitureModel';
import { Pin, PinLabels, PinTracker, usePinPositions } from './BoxPins';
import { CAMERA_FOV, fitCamera } from './cameraFit';
import { appearanceOf, loadedItems } from './furnitureShapes';
import { releaseTouches } from './touchHandover';
import { Space3DProps, TruckType, TRUCK_DIMENSIONS, SimulationTruckResult } from '../../types/simulation';
import { optimizeOBB, packMultiTruck } from '../../binPacking/packer';
import { OBBItem, TruckPlacement } from '../../binPacking/types';

interface LoadedFurniture extends ReturnType<typeof appearanceOf> {
  width: number;
  depth: number;
  height: number;
}

const TRUCK_SPACING_GAP = 1.5;

const calculateTruckXOffset = (trucks: TruckPlacement[], index: number): number => {
  let offset = 0;
  for (let i = 0; i < index; i++) {
    const dims = TRUCK_DIMENSIONS[trucks[i].type as TruckType];
    offset += dims.width + TRUCK_SPACING_GAP;
  }
  return offset;
};

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

interface AnimatedControlsProps {
  truckType?: TruckType;
  targetPosition: [number, number, number];
  cameraPosition: [number, number, number];
  animationDuration?: number;
  controlsRef: React.RefObject<any>;
}

const AnimatedControls: React.FC<AnimatedControlsProps> = ({
  truckType,
  targetPosition,
  cameraPosition,
  animationDuration = 800,
  controlsRef,
}) => {

  const cameraDistance = useMemo(() => {
    if (!truckType) return { min: 5, max: 100 };
    const dims = TRUCK_DIMENSIONS[truckType];
    const maxDim = Math.max(dims.width, dims.depth, dims.height);
    return { min: maxDim * 0.75, max: maxDim * 10 };
  }, [truckType]);

  const camera = useThree(state => state.camera);
  const redraw = useThree(state => state.invalidate);
  useEffect(() => {
    camera.position.set(...cameraPosition);
    redraw();
  }, [camera, cameraPosition, redraw]);

  const animState = useRef({
    isAnimating: false,
    startTime: 0,
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3(),
  });

  useEffect(() => {
    if (!controlsRef.current) return;

    const current = controlsRef.current.target.clone();
    const target = new THREE.Vector3(...targetPosition);

    if (current.distanceTo(target) < 0.01) return;

    animState.current = {
      isAnimating: true,
      startTime: performance.now(),
      startTarget: current,
      endTarget: target,
    };
    redraw();
  }, [targetPosition, redraw]);

  useFrame(() => {
    if (!controlsRef.current || !animState.current.isAnimating) return;

    const elapsed = performance.now() - animState.current.startTime;
    const progress = Math.min(elapsed / animationDuration, 1);
    const eased = easeOutCubic(progress);

    controlsRef.current.target.lerpVectors(
      animState.current.startTarget,
      animState.current.endTarget,
      eased
    );

    if (progress >= 1) {
      animState.current.isAnimating = false;
    }
    redraw();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping={true}
      enablePan={false}
      dampingFactor={0.05}
      minDistance={cameraDistance.min}
      maxDistance={cameraDistance.max}
      maxPolarAngle={Math.PI / 2.1}
    />
  );
};

function PinchZoomController({ zoomDeltaRef, controlsRef }: {
  zoomDeltaRef: React.RefObject<number>;
  controlsRef: React.RefObject<any>;
}) {
  useFrame(() => {
    const delta = zoomDeltaRef.current ?? 0;
    if (Math.abs(delta) < 0.001 || !controlsRef.current) return;
    (zoomDeltaRef as React.MutableRefObject<number>).current = 0;

    const controls = controlsRef.current;
    const target = controls.target.clone() as THREE.Vector3;
    const dir = controls.object.position.clone().sub(target);
    const currentDist = dir.length();
    const newDist = Math.max(
      controls.minDistance,
      Math.min(controls.maxDistance, currentDist * (1 - delta * 2))
    );
    controls.object.position.copy(target.add(dir.normalize().multiplyScalar(newDist)));
    controls.update();
  });
  return null;
}

const extractBaseId = (instanceId: string): string => {
  const lastUnderscoreIdx = instanceId.lastIndexOf('_');
  if (lastUnderscoreIdx === -1) return instanceId;

  const suffix = instanceId.substring(lastUnderscoreIdx + 1);
  if (/^\d+$/.test(suffix)) {
    return instanceId.substring(0, lastUnderscoreIdx);
  }

  return instanceId;
};

interface MultiTruckSceneProps {
  trucks: TruckPlacement[];
  visibleItemIds: Set<string>;
  loadedFurniture: Map<string, LoadedFurniture>;
  resetKey: number;
  highlightedItemIds?: Set<string> | null;
}

const MultiTruckScene: React.FC<MultiTruckSceneProps> = ({
  trucks,
  visibleItemIds,
  loadedFurniture,
  resetKey,
  highlightedItemIds,
}) => {
  return (
    <group>
      {trucks.map((truck, truckIdx) => {
        const xOffset = calculateTruckXOffset(trucks, truckIdx);
        const loaded = loadedItems(truck.placements);

        return (
          <group key={truckIdx} position={[xOffset, 0, 0]}>
            <TruckContainer truckType={truck.type as TruckType} />
            {truck.placements.map((placement) => {
              const baseId = extractBaseId(placement.itemId);
              const furniture = loadedFurniture.get(baseId);
              if (!furniture) return null;

              const lit = !!highlightedItemIds?.has(placement.itemId);
              return (
                <FurnitureModel
                  key={`${resetKey}-${truckIdx}-${placement.itemId}`}
                  shape={furniture.shape}
                  color={furniture.color}
                  placement={placement}
                  loaded={loaded.has(placement.itemId)}
                  visible={visibleItemIds.has(placement.itemId)}
                  lit={lit}
                  dimmed={!!highlightedItemIds && !lit}
                />
              );
            })}
          </group>
        );
      })}
    </group>
  );
};

export interface Space3DHandle {
  play: () => void;
}

const Space3D = forwardRef<Space3DHandle, Space3DProps>(({
  furniture,
  truckType,
  packing,
  autoPlay = false,
  instantResult = false,
  highlightedItemIds,
  pins,
  onAnimationComplete,
  onTrucksChange,
}, ref) => {
  const [loadedFurniture, setLoadedFurniture] = useState<Map<string, LoadedFurniture>>(new Map());
  const [trucks, setTrucks] = useState<TruckPlacement[]>([]);
  const [currentTruckIndex, setCurrentTruckIndex] = useState(0);
  const [visibleItemIds, setVisibleItemIds] = useState<Set<string>>(new Set());
  const [isPlaying, setIsPlaying] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [packingMessage, setPackingMessage] = useState('');
  const [simulationState, setSimulationState] = useState<'idle' | 'running' | 'completed'>('idle');
  const simulationStateRef = useRef<'idle' | 'running' | 'completed'>('idle');
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const orbitControlsRef = useRef<any>(null);
  const zoomDeltaRef = useRef<number>(0);
  const lastPinchDistRef = useRef<number | null>(null);

  const pinchResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: (_, gs) => gs.numberActiveTouches === 2,
      onMoveShouldSetPanResponder: (_, gs) => gs.numberActiveTouches === 2,
      onPanResponderGrant: (e) => {
        lastPinchDistRef.current = null;
        const canvas = orbitControlsRef.current?.domElement;
        if (canvas) releaseTouches(canvas, e.nativeEvent.touches);
      },
      onPanResponderMove: (e) => {
        const touches = e.nativeEvent.touches;
        if (touches.length !== 2) return;
        const dx = touches[0].pageX - touches[1].pageX;
        const dy = touches[0].pageY - touches[1].pageY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (lastPinchDistRef.current != null) {
          zoomDeltaRef.current += (dist - lastPinchDistRef.current) / 200;
          invalidate();
        }
        lastPinchDistRef.current = dist;
      },
      onPanResponderRelease: () => { lastPinchDistRef.current = null; },
      onPanResponderTerminate: () => { lastPinchDistRef.current = null; },
    })
  ).current;

  const pendingItemsRef = useRef<{ itemId: string; truckIdx: number }[]>([]);
  const prevTrucksRef = useRef<{ types: string; count: number }>({
    types: '',
    count: 0,
  });

  const scheduleNextRef = useRef<() => void>(() => {});

  const hasSimulation = furniture && furniture.length > 0;
  const currentTruck = trucks[currentTruckIndex];
  const currentTruckType = currentTruck?.type || truckType || '2.5ton';

  useEffect(() => {
    if (!furniture || furniture.length === 0) {
      setLoadedFurniture(new Map());
      return;
    }

    const loaded = new Map<string, LoadedFurniture>();
    furniture.forEach((f) => {
      const id = String(f.furnitureId);
      const w = Math.max(f.width / 1000, 0.001);
      const d = Math.max(f.depth / 1000, 0.001);
      const h = Math.max(f.height / 1000, 0.001);
      loaded.set(id, { ...appearanceOf(f), width: w, depth: d, height: h });
    });

    setLoadedFurniture(loaded);
  }, [furniture]);

  useEffect(() => {
    if (loadedFurniture.size === 0 || !furniture || furniture.length === 0) {
      setTrucks([]);
      setPackingMessage('');
      return;
    }

    const items: OBBItem[] = [];
    furniture.forEach((f) => {
      const baseId = String(f.furnitureId);
      const loadedItem = loadedFurniture.get(baseId);
      if (!loadedItem) return;

      const qty = f.quantity ?? 1;
      if (qty <= 0) return;
      for (let copyIndex = 0; copyIndex < qty; copyIndex++) {
        items.push({
          id: `${baseId}_${copyIndex}`,
          width: loadedItem.width * 100,
          depth: loadedItem.depth * 100,
          height: loadedItem.height * 100,
        });
      }
    });

    const packT0 = performance.now();
    console.log(`[Packing] 시작 | 아이템: ${items.length}개`);

    let newTrucks: TruckPlacement[];
    let newMessage: string;

    if (truckType) {
      const result = optimizeOBB(items, truckType);
      console.log(`[Packing] 단일 트럭 완료 | ${(performance.now() - packT0).toFixed(0)}ms`);

      newTrucks = [{
        type: truckType,
        placements: result.placedItems,
        utilization: result.volumeUtilization,
      }];
      newMessage = result.message;
    } else {
      const result = packing ?? packMultiTruck(items);
      console.log(`[Packing] 멀티트럭 완료 | ${result.trucks.length}대 | ${(performance.now() - packT0).toFixed(0)}ms`);

      newTrucks = result.trucks;
      newMessage = result.message;
    }

    const newTruckTypes = newTrucks.map(t => t.type).join(',');
    const newTruckCount = newTrucks.length;
    const prevTypes = prevTrucksRef.current.types;
    const prevCount = prevTrucksRef.current.count;

    const isSameTruckConfig = (prevTypes === newTruckTypes && prevCount === newTruckCount);

    const newAllItemIds = new Set<string>();
    newTrucks.forEach(t => t.placements.forEach(p => newAllItemIds.add(p.itemId)));

    setTrucks(newTrucks);
    setPackingMessage(newMessage);

    if (instantResult) {
      setVisibleItemIds(newAllItemIds);
      setSimulationState('completed');
      simulationStateRef.current = 'completed';
      onAnimationComplete?.();
      return;
    }

    if (!isSameTruckConfig) {
      console.log('[시뮬레이션] 트럭 구성 변경 → 전체 초기화');
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setCurrentTruckIndex(0);
      setVisibleItemIds(new Set());
      setResetKey(k => k + 1);
      pendingItemsRef.current = [];
      setIsPlaying(false);
      setSimulationState('idle');
      simulationStateRef.current = 'idle';
    } else {
      setVisibleItemIds(prev => {
        const updated = new Set<string>();
        prev.forEach(id => {
          if (newAllItemIds.has(id)) {
            updated.add(id);
          }
        });

        const newPending: { itemId: string; truckIdx: number }[] = [];
        newTrucks.forEach((truck, truckIdx) => {
          truck.placements.forEach(p => {
            if (!updated.has(p.itemId)) {
              newPending.push({ itemId: p.itemId, truckIdx });
            }
          });
        });

        if (newPending.length > 0 &&
            (simulationStateRef.current === 'running' || simulationStateRef.current === 'completed')) {
          console.log(`[시뮬레이션] 점진적 업데이트: ${newPending.length}개 새 아이템 (카메라 유지)`);
          newPending.forEach((item, idx) => {
            setTimeout(() => {
              setVisibleItemIds(prev => {
                const next = new Set(prev);
                next.add(item.itemId);
                return next;
              });
            }, idx * 200);
          });
        }

        return updated;
      });
    }

    prevTrucksRef.current = { types: newTruckTypes, count: newTruckCount };
  }, [loadedFurniture, truckType, furniture, instantResult, packing]);

  useEffect(() => {
    if (onTrucksChange && trucks.length > 0) {
      const truckCounts = trucks.reduce((acc, truck) => {
        const type = truck.type as TruckType;
        acc[type] = (acc[type] || 0) + 1;
        return acc;
      }, {} as Record<TruckType, number>);

      const truckResults: SimulationTruckResult[] = Object.entries(truckCounts).map(
        ([type, quantity]) => ({ type: type as TruckType, quantity })
      );

      onTrucksChange(truckResults);
    }
  }, [trucks, onTrucksChange]);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (autoPlay && trucks.length > 0 && !isPlaying && visibleItemIds.size === 0 && simulationState === 'idle') {
      play();
    }
  }, [autoPlay, trucks.length, visibleItemIds.size, simulationState]);

  const trucksRef = useRef(trucks);
  const currentTruckIndexRef = useRef(currentTruckIndex);

  useEffect(() => {
    trucksRef.current = trucks;
  }, [trucks]);

  useEffect(() => {
    currentTruckIndexRef.current = currentTruckIndex;
  }, [currentTruckIndex]);

  const scheduleNext = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(() => {
      const pending = pendingItemsRef.current;

      if (pending.length === 0) {
        setIsPlaying(false);
        setSimulationState('completed');
        simulationStateRef.current = 'completed';
        onAnimationComplete?.();
        return;
      }

      const nextItem = pending.shift()!;
      const currentIdx = currentTruckIndexRef.current;

      if (nextItem.truckIdx !== currentIdx) {
        pending.unshift(nextItem);

        timerRef.current = setTimeout(() => {
          setCurrentTruckIndex(nextItem.truckIdx);
          timerRef.current = setTimeout(() => scheduleNext(), 800);
        }, 500);
        return;
      }

      setVisibleItemIds(prev => {
        const next = new Set(prev);
        next.add(nextItem.itemId);
        return next;
      });

      scheduleNext();
    }, 200);
  }, [onAnimationComplete]);

  useEffect(() => {
    scheduleNextRef.current = scheduleNext;
  }, [scheduleNext]);

  const play = useCallback(() => {
    setCurrentTruckIndex(0);
    setVisibleItemIds(new Set());
    setResetKey(k => k + 1);
    setIsPlaying(true);
    setSimulationState('running');
    simulationStateRef.current = 'running';

    const allItems: { itemId: string; truckIdx: number }[] = [];
    trucks.forEach((truck, truckIdx) => {
      truck.placements.forEach(p => {
        allItems.push({ itemId: p.itemId, truckIdx });
      });
    });
    pendingItemsRef.current = allItems;

    setTimeout(() => {
      scheduleNext();
    }, 100);
  }, [scheduleNext, trucks]);

  useImperativeHandle(ref, () => ({ play }), [play]);

  const reset = useCallback(() => {
    setIsPlaying(false);
    setCurrentTruckIndex(0);
    setVisibleItemIds(new Set());
    setResetKey(k => k + 1);
    setSimulationState('idle');
    simulationStateRef.current = 'idle';
    pendingItemsRef.current = [];
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const goToTruck = useCallback((index: number) => {
    if (isPlaying) return;
    setCurrentTruckIndex(index);
  }, [isPlaying]);

  const [aspect, setAspect] = useState(0);
  const cameraPosition = useMemo(() => {
    const types = trucks.length ? trucks.map(truck => truck.type as TruckType) : [currentTruckType as TruckType];
    const sizes = types.map(type => TRUCK_DIMENSIONS[type]);
    const last = trucks.length ? calculateTruckXOffset(trucks, trucks.length - 1) : 0;
    const left = -sizes[0].width / 2, right = last + sizes[sizes.length - 1].width / 2;
    const height = Math.max(...sizes.map(size => size.height));
    const depth = Math.max(...sizes.map(size => size.depth));
    return fitCamera([(left + right) / 2, height / 2, 0], [right - left, height, depth], aspect || 1);
  }, [trucks, currentTruckType, aspect]);

  const containerCenter = useMemo((): [number, number, number] => {
    const dims = TRUCK_DIMENSIONS[currentTruckType as keyof typeof TRUCK_DIMENSIONS] || TRUCK_DIMENSIONS['2.5ton'];

    if (simulationState === 'completed' && trucks.length > 1) {
      const firstTruckX = 0;
      const lastTruckX = calculateTruckXOffset(trucks, trucks.length - 1);
      const centerX = (firstTruckX + lastTruckX) / 2;
      return [centerX, dims.height / 2, 0];
    }

    const xOffset = calculateTruckXOffset(trucks, currentTruckIndex);
    return [xOffset, dims.height / 2, 0];
  }, [currentTruckType, trucks, currentTruckIndex, simulationState]);

  const pinList = useMemo((): Pin[] => trucks.flatMap((truck, truckIdx) => truck.placements.flatMap(item => {
    const label = visibleItemIds.has(item.itemId) && pins?.get(item.itemId);
    if (!label) return [];
    const x = calculateTruckXOffset(trucks, truckIdx) + item.x / 100;
    return [{ id: item.itemId, label, position: [x, (item.y + item.height) / 100, item.z / 100] }];
  })), [trucks, pins, visibleItemIds]);
  const pinPositions = usePinPositions(pinList);

  return (
    <View
      style={styles.canvasContainer} {...(Platform.OS === 'web' ? undefined : pinchResponder.panHandlers)}
      onLayout={({ nativeEvent: { layout } }) => { if (layout.height > 0) setAspect(layout.width / layout.height); }}
    >
      <Canvas
        frameloop="demand"
        camera={{ position: cameraPosition, fov: CAMERA_FOV }}
        gl={{ antialias: true, alpha: true }}
        onCreated={({ invalidate }) => invalidate(60)}
      >
        <color attach="background" args={['#FFFFFF']} />
        {hasSimulation && trucks.length > 0 ? (
          <MultiTruckScene
            trucks={trucks}
            visibleItemIds={visibleItemIds}
            loadedFurniture={loadedFurniture}
            resetKey={resetKey}
            highlightedItemIds={highlightedItemIds}
          />
        ) : (
          <TruckContainer truckType="2.5ton" />
        )}

        <PinTracker pins={pinList} positions={pinPositions} />
        <PinchZoomController zoomDeltaRef={zoomDeltaRef} controlsRef={orbitControlsRef} />
        <AnimatedControls
          truckType={hasSimulation ? currentTruckType as TruckType : undefined}
          targetPosition={containerCenter}
          cameraPosition={cameraPosition}
          controlsRef={orbitControlsRef}
        />
      </Canvas>

      <PinLabels pins={pinList} positions={pinPositions} />

      {hasSimulation && trucks.length === 0 && (
        <View style={styles.controlsOverlay}>
          <Text style={styles.loadingText}>배치 계산 중...</Text>
        </View>
      )}
      {hasSimulation && simulationState === 'running' && (
        <View style={styles.controlsOverlay}>
          <Text style={styles.loadingText}>적재 중...</Text>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  canvasContainer: {
    width: '100%',
    height: '100%',
    borderRadius: 4,
    overflow: 'hidden',
  },
  controlsOverlay: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  loadingText: {
    color: 'white',
    fontSize: 14,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
});

export default Space3D;
