import React, { useRef, useEffect, useMemo, useState, useCallback, forwardRef, useImperativeHandle } from 'react';
import ResizeObserverPolyfill from 'resize-observer-polyfill';
if (typeof window !== 'undefined' && !window.ResizeObserver) {
  window.ResizeObserver = ResizeObserverPolyfill;
}
import { View, Text, StyleSheet, Platform } from 'react-native';
import { Canvas as WebCanvas } from '@react-three/fiber';

const Canvas: typeof WebCanvas = Platform.OS === 'web'
  ? WebCanvas
  : require('@react-three/fiber/native').Canvas;
import TruckContainer from './TruckContainer';
import { PinLabels, PinTracker, usePinPositions } from './BoxPins';
import { CAMERA_FOV, fitCamera } from './cameraFit';
import { MultiTruckScene } from './MultiTruckScene';
import { AnimatedControls, PinchZoomController } from './SceneControls';
import { furnitureSizes, LoadedFurniture, packingItems, pinsFor, truckCounts, truckOffset, viewCenter } from './sceneLayout';
import { usePinchZoom } from './usePinchZoom';
import { Space3DProps, TruckType, TRUCK_DIMENSIONS } from '../../types/simulation';
import { optimizeOBB, packMultiTruck } from '../../binPacking/packer';
import { TruckPlacement } from '../../binPacking/types';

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
  const { zoomDeltaRef, pinchResponder } = usePinchZoom(orbitControlsRef);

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

    const loaded = furnitureSizes(furniture);
    setLoadedFurniture(loaded);
  }, [furniture]);

  useEffect(() => {
    if (loadedFurniture.size === 0 || !furniture || furniture.length === 0) {
      setTrucks([]);
      setPackingMessage('');
      return;
    }

    const items = packingItems(furniture, loadedFurniture);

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
      const truckResults = truckCounts(trucks);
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
    const last = trucks.length ? truckOffset(trucks, trucks.length - 1) : 0;
    const left = -sizes[0].width / 2, right = last + sizes[sizes.length - 1].width / 2;
    const height = Math.max(...sizes.map(size => size.height));
    const depth = Math.max(...sizes.map(size => size.depth));
    return fitCamera([(left + right) / 2, height / 2, 0], [right - left, height, depth], aspect || 1);
  }, [trucks, currentTruckType, aspect]);

  const containerCenter = useMemo(
    () => viewCenter(trucks, currentTruckIndex, currentTruckType, simulationState === 'completed'),
    [currentTruckType, trucks, currentTruckIndex, simulationState],
  );

  const pinList = useMemo(() => pinsFor(trucks, pins, visibleItemIds), [trucks, pins, visibleItemIds]);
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
