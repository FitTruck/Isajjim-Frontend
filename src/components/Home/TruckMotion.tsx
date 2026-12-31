import React, { useEffect, useMemo, useRef } from 'react';
import { AppState } from 'react-native';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { TRUCK_BODY } from '../Space/furnitureColors';
import { truckShape } from '../Space/truckShape';
import { lampGlow, wheelAngle } from './truckMotionTiming';

const SIDES = [1, -1] as const;
const FRAME_MS = 1000 / 30;
const HALO = 28;
/** 이보다 오래 기다리면 그리기가 느린 기기로 본다. */
const SLOW_MS = 2;
const LONGEST_REST_MS = 1000;

/** 반지름이 1인 바퀴에 뚫린 구멍 여섯 개 */
function holesGeometry() {
  const holes = Array.from({ length: 6 }, (_, i) => {
    const angle = (i * Math.PI) / 3;
    return new THREE.Shape().absarc(0.42 * Math.cos(angle), 0.42 * Math.sin(angle), 0.09, 0, 2 * Math.PI);
  });
  return new THREE.ShapeGeometry(holes, 8);
}

/** 가운데가 밝고 가장자리로 갈수록 투명해지는 원 */
function haloGeometry() {
  const geometry = new THREE.CircleGeometry(1, 24);
  const { r, g, b } = new THREE.Color(TRUCK_BODY.tailLit);
  const colors = Array.from({ length: geometry.attributes.position.count }, (_, i) => [r, g, b, i ? 0 : 0.55]);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors.flat(), 4));
  return geometry;
}

/** 바퀴가 천천히 구르고 뒤쪽 등이 깜빡이게 한다. */
export default function TruckMotion({ type, moving }: { type: string; moving: boolean }) {
  const { wheels, lamps } = truckShape(type);
  const wheelRefs = useRef<(THREE.Group | null)[]>([]);
  const glow = useRef<THREE.Group>(null);
  const started = useRef(0);
  const redraw = useThree(state => state.invalidate);
  const gl = useThree(state => state.gl);
  const holes = useMemo(holesGeometry, []);
  const halo = useMemo(haloGeometry, []);
  useEffect(
    () => () => {
      holes.dispose();
      halo.dispose();
    },
    [holes, halo],
  );

  // 배터리를 아끼려고 1초에 30번까지만 그린다. 앱에서는 요청한 장면이 뒤에서 차례로 그려지므로, 기기가 느리면 밀린
  // 장면이 끝없이 쌓여 드래그가 늦게 보인다. 그래서 앞 장면이 끝나기를 기다렸다가 걸린 시간만큼 더 쉰다.
  // 앱이 가려지는 순간에 기다리면 돌아올 때까지 멈추므로, 빠른 기기에서는 1초에 한 번만 확인한다.
  useEffect(() => {
    redraw();
    if (!moving) return;
    started.current = performance.now();
    let timer: ReturnType<typeof setTimeout>;
    let unchecked = 0;
    let rest = FRAME_MS;
    const next = () => {
      if (AppState.currentState === 'inactive' || AppState.currentState === 'background') {
        timer = setTimeout(next, LONGEST_REST_MS);
        return;
      }
      let waited = 0;
      if (unchecked > 0) unchecked -= 1;
      else {
        const asked = performance.now();
        gl.getContext().getError();
        waited = performance.now() - asked;
        // 오래 쉰 뒤에는 느린 기기도 다 그려 둔 상태라 빠르다고 볼 수 없다.
        if (waited < SLOW_MS && rest === FRAME_MS) unchecked = 30;
      }
      redraw();
      rest = Math.min(LONGEST_REST_MS, Math.max(FRAME_MS, waited * 4));
      timer = setTimeout(next, rest);
    };
    timer = setTimeout(next, FRAME_MS);
    return () => clearTimeout(timer);
  }, [moving, redraw, gl]);

  useFrame(() => {
    const elapsed = moving ? performance.now() - started.current : 0;
    wheelRefs.current.forEach(wheel => {
      if (wheel) wheel.rotation.x = wheelAngle(elapsed);
    });
    const light = lampGlow(elapsed);
    if (!glow.current) return;
    glow.current.visible = light > 0;
    glow.current.children.forEach(child => {
      ((child as THREE.Mesh).material as THREE.Material).opacity = light;
    });
  });

  return (
    <group scale={0.01}>
      {wheels.flatMap(({ center: [x, y, z], radius }, i) =>
        SIDES.map((side, j) => (
          <group
            key={`${i}-${side}`}
            position={[side * x, y, z]}
            ref={node => {
              wheelRefs.current[i * SIDES.length + j] = node;
            }}
          >
            <mesh geometry={holes} rotation-y={(side * Math.PI) / 2} scale={radius}>
              <meshBasicMaterial color={TRUCK_BODY.dark.dark} toneMapped={false} />
            </mesh>
          </group>
        )),
      )}
      <group ref={glow} visible={false}>
        {lamps.flatMap((lamp, i) => {
          const xs = lamp.map(([x]) => x);
          const ys = lamp.map(([, y]) => y);
          const [left, right, low, high] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
          const x = (left + right) / 2;
          const y = (low + high) / 2;
          const z = lamp[0][2];
          return [
            <mesh key={`lamp-${i}`} position={[x, y, z + 1]}>
              <planeGeometry args={[right - left, high - low]} />
              <meshBasicMaterial color={TRUCK_BODY.tailLit} transparent toneMapped={false} depthWrite={false} />
            </mesh>,
            <mesh key={`halo-${i}`} geometry={halo} position={[x, y, z + 2]} scale={[HALO, HALO * 0.8, 1]}>
              <meshBasicMaterial vertexColors transparent toneMapped={false} depthWrite={false} />
            </mesh>,
          ];
        })}
      </group>
    </group>
  );
}
