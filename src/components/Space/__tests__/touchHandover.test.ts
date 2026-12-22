import { describe, expect, it } from '@jest/globals';
import { PerspectiveCamera } from 'three';
import { OrbitControls } from 'three-stdlib';
import { releaseTouches } from '../touchHandover';

type Listener = (event: any) => void;

// @react-three/fiber가 네이티브에서 쓰는 가짜 canvas와 같은 동작
function fakeCanvas() {
  const listeners = new Map<string, Listener[]>();
  const canvas: any = {
    style: {}, clientWidth: 400, clientHeight: 400,
    addEventListener: (type: string, listener: Listener) => listeners.set(type, [...(listeners.get(type) ?? []), listener]),
    removeEventListener: (type: string, listener: Listener) =>
      listeners.set(type, (listeners.get(type) ?? []).filter(item => item !== listener)),
    dispatchEvent: (event: any) => listeners.get(event.type)?.forEach(listener => listener(event)),
    setPointerCapture() {}, releasePointerCapture() {},
  };
  canvas.ownerDocument = canvas;
  return canvas;
}

describe('두 손가락 확대 뒤의 회전', () => {
  const setUp = () => {
    const camera = new PerspectiveCamera();
    camera.position.set(6, 4, 6);
    const canvas = fakeCanvas();
    const controls = new OrbitControls(camera, canvas);
    controls.update();
    const touch = (type: string, pointerId: number, pageX: number) =>
      canvas.dispatchEvent({ type, pointerId, pageX, pageY: 100, pointerType: 'touch' });
    return { camera, canvas, controls, touch };
  };
  const drag = (touch: (type: string, id: number, x: number) => void, id: number) => {
    touch('pointerdown', id, 200);
    [210, 230, 250].forEach(x => touch('pointermove', id, x));
    touch('pointerup', id, 250);
  };

  // 첫 손가락이 닿은 뒤 확대가 터치를 가져가 pointerup이 오지 않는다. 다음 터치의 번호는 같을 수도 다를 수도 있다.
  it.each([0, 1])('손가락 번호가 %i이어도 카메라가 깨지지 않고 한 손가락 회전만 한다', nextId => {
    const { camera, canvas, controls, touch } = setUp();
    touch('pointerdown', 0, 100);
    releaseTouches(canvas, [{ identifier: 0 }, { identifier: 1 }]);

    const target = controls.target.clone(), distance = camera.position.length(), angle = controls.getAzimuthalAngle();
    drag(touch, nextId);

    expect(camera.position.toArray().every(Number.isFinite)).toBe(true);
    expect(camera.position.distanceTo(controls.target)).toBeCloseTo(distance);
    expect(controls.target.distanceTo(target)).toBeCloseTo(0);
    expect(controls.getAzimuthalAngle()).not.toBeCloseTo(angle);
  });
});
