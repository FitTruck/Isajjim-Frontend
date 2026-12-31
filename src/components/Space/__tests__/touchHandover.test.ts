import { describe, expect, it } from '@jest/globals';
import { PerspectiveCamera } from 'three';
import { OrbitControls } from 'three-stdlib';
import { releaseLostTouches } from '../touchHandover';

type Listener = (event: any) => void;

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

describe('손가락을 빼앗긴 뒤의 회전', () => {
  const setUp = () => {
    const camera = new PerspectiveCamera();
    camera.position.set(6, 4, 6);
    const canvas = fakeCanvas();
    const controls = new OrbitControls(camera, canvas);
    controls.update();
    releaseLostTouches(canvas);
    const touch = (type: string, pointerId: number, pageX: number) =>
      canvas.dispatchEvent({ type, pointerId, pageX, pageY: 100, pointerType: 'touch' });
    return { camera, canvas, controls, touch };
  };
  const drag = (touch: (type: string, id: number, x: number) => void, id: number) => {
    touch('pointerdown', id, 200);
    [210, 230, 250].forEach(x => touch('pointermove', id, x));
    touch('pointerup', id, 250);
  };

  it.each([
    { held: [0], nextId: 0 }, { held: [0], nextId: 1 }, { held: [0, 1], nextId: 0 }, { held: [0, 1], nextId: 2 },
  ])('손가락 $held를 빼앗겨도 다음 손가락 $nextId는 카메라를 깨지 않고 회전만 한다', ({ held, nextId }) => {
    const { camera, controls, touch } = setUp();
    held.forEach(id => touch('pointerdown', id, 100 + id * 50));
    touch('pointermove', 0, 110);
    touch('lostpointercapture', 0, 110);

    const target = controls.target.clone(), distance = camera.position.length(), angle = controls.getAzimuthalAngle();
    drag(touch, nextId);

    expect(camera.position.toArray().every(Number.isFinite)).toBe(true);
    expect(camera.position.distanceTo(controls.target)).toBeCloseTo(distance);
    expect(controls.target.distanceTo(target)).toBeCloseTo(0);
    expect(controls.getAzimuthalAngle()).not.toBeCloseTo(angle);
  });
});
