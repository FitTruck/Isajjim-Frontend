import { describe, expect, it } from '@jest/globals';
import * as THREE from 'three';
import { TRUCK_DIMENSIONS } from '../../../domain/truck/simulation';
import { CAMERA_FOV, fitCamera, fitTurningCamera } from '../cameraFit';

function projected(size: [number, number, number], aspect: number) {
  const center = new THREE.Vector3(3, size[1] / 2, 0);
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, aspect, 0.1, 1000);
  camera.position.set(...fitCamera(center.toArray(), size, aspect));
  camera.lookAt(center);
  camera.updateMatrixWorld();
  return [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z =>
    new THREE.Vector3(x * size[0] / 2, y * size[1] / 2, z * size[2] / 2).add(center).project(camera))));
}

describe('트럭 전체가 보이는 카메라 위치', () => {
  const trucks = Object.values(TRUCK_DIMENSIONS).map(t => [t.width, t.height, t.depth] as [number, number, number]);
  const scenes: [number, number, number][] = [...trucks, [12, 2.4, 6.2]];

  it.each([0.5, 1, 1.3, 2.5])('화면 비율 %s에서 트럭이 잘리지 않고 화면을 충분히 채운다', aspect => {
    for (const size of scenes) {
      const reach = Math.max(...projected(size, aspect).map(p => Math.max(Math.abs(p.x), Math.abs(p.y))));
      expect(reach).toBeLessThanOrEqual(1);
      expect(reach).toBeGreaterThan(0.85);
    }
  });

  it.each([1, 4 / 3])('화면 비율 %s에서 트럭을 어느 각도로 돌려도 잘리지 않는다', aspect => {
    for (const size of trucks) {
      const camera = new THREE.PerspectiveCamera(CAMERA_FOV, aspect, 0.1, 1000);
      camera.position.set(...fitTurningCamera(size, aspect));
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      const reaches = Array.from({ length: 360 }, (_, degree) => Math.max(...[-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => {
        const p = new THREE.Vector3(x * size[0] / 2, y * size[1] / 2, z * size[2] / 2)
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), degree * Math.PI / 180).project(camera);
        return Math.max(Math.abs(p.x), Math.abs(p.y));
      })))));
      expect(Math.max(...reaches)).toBeLessThanOrEqual(1);
      expect(Math.max(...reaches)).toBeGreaterThan(0.85);
    }
  });
});
