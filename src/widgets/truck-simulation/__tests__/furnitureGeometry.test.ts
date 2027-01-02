import { describe, expect, it } from '@jest/globals';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { Vector3 } from 'three';
import { Orientation } from '../../../domain/bin-packing/types';
import { furnitureTranslations } from '../../../domain/furniture/Translator';
import { furnitureFaces } from '../furnitureFaces';
import { buildModel } from '../furnitureGeometry';
import { FURNITURE_KINDS, type FurnitureKind, kindOf, looksOf } from '../furnitureKinds';

const kinds = Object.keys(FURNITURE_KINDS) as FurnitureKind[];
const IMAGE_FACES: Partial<Record<FurnitureKind, string[]>> = { fan: ['front'], plant: [], lamp: [], bedding: [], plain: [] };
const upright = { width: 180, height: 90, depth: 80, orientation: Orientation.LWH };

describe('가구 이미지 종류', () => {
  const size = { width: 900, depth: 450 };

  it.each([[550, 400, 'danplaBox'], [400, 550, 'danplaBox'], [480, 380, 'postBox']])('%s×%s 박스는 %s로 그린다', (width, depth, kind) => {
    expect(kindOf({ label: 'box', type: 'box', width, depth })).toBe(kind);
  });

  it('목록에 없는 물건과 분해하거나 접은 짐은 박스로 그리지 않는다', () => {
    expect(kindOf({ label: 'SOFA', ...size })).toBe('sofa');
    expect(kindOf({ label: 'SOFA', transportChoice: 'ALLOW_SIDE', ...size })).toBe('sofa');
    expect(kindOf({ label: 'DESK', transportChoice: '094.167.59', ...size })).toBe('plain');
    expect(kindOf({ label: 'CURTAIN', transportChoice: 'FOLDED_CURTAIN', ...size })).toBe('bedding');
    expect(kindOf({ label: '알 수 없음', ...size })).toBe('plain');
    expect(kindOf({ label: 'constructor', ...size })).toBe('plain');
  });

  it('이름을 붙인 품목은 모두 번역 목록에 있거나 백엔드가 쓰는 이름이다', () => {
    const labels = kinds.flatMap(kind => FURNITURE_KINDS[kind].labels.split(' ').filter(Boolean));
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels.filter(label => !(label in furnitureTranslations))).toEqual(['NIGHTSTAND']);
  });

  it.each(kinds)('%s에 필요한 이미지 파일이 있고 코드에 연결돼 있다', kind => {
    const source = readFileSync(join(__dirname, '../furnitureImages.ts'), 'utf8');
    for (const face of IMAGE_FACES[kind] ?? ['front', 'side', 'top']) {
      expect(existsSync(join(__dirname, `../../../../assets/furniture/${kind}/${face}.png`))).toBe(true);
      expect(source).toContain(`assets/furniture/${kind}/${face}.png`);
    }
  });
});

describe('화분을 담은 박스', () => {
  const plants = [
    { x: 0, z: 0, width: 200, depth: 300, height: 450 },
    { x: 200, z: 0, width: 200, depth: 300, height: 200 },
  ];
  const box = { furnitureId: 'packed-box', label: 'box', type: 'box', quantity: 2, width: 550, depth: 400, height: 350 };

  it('화분을 담은 박스만 화분으로 그리고 다른 박스는 그대로 그린다', () => {
    const lookOf = looksOf([{ ...box, plants: { 1: plants } }]);
    expect(lookOf('packed-box_0')).toEqual({ kind: 'danplaBox' });
    expect(lookOf('packed-box_1')).toEqual({ kind: 'plant', plants });
    expect(lookOf('unknown_0')).toBeUndefined();
  });

  it.each<[Orientation, 'x' | 'z', 'x' | 'z', number, number]>([[Orientation.LWH, 'x', 'z', 55, 40], [Orientation.WLH, 'z', 'x', 40, 55]])(
    '%s 방향의 박스 자리 가운데에 화분을 실제 크기로 모두 그린다', (orientation, across, front, width, depth) => {
      const placement = { x: 5, y: 10, z: -20, width, depth, height: 46, orientation };
      const parts = furnitureFaces('plant', placement, false, plants);
      expect(parts).toHaveLength(furnitureFaces('plant', placement).length * 2);
      expect(parts.flatMap(part => part.faces).every(face => !face.image)).toBe(true);
      const low = (axis: 'x' | 'y' | 'z') => Math.min(...parts.map(part => part[`${axis}0`]));
      const high = (axis: 'x' | 'y' | 'z') => Math.max(...parts.map(part => part[`${axis}1`]));
      expect([low('y'), high('y')]).toEqual([10, expect.closeTo(55)]);
      expect([low(across), high(across)]).toEqual([expect.closeTo(placement[across] - 20), expect.closeTo(placement[across] + 20)]);
      expect([low(front), high(front)]).toEqual([expect.closeTo(placement[front] - 15), expect.closeTo(placement[front] + 15)]);
    });
});

describe('이미지를 입힌 가구', () => {
  it.each(kinds)('%s 모형은 측정한 크기를 지킨다', kind => {
    const { faces } = buildModel(kind, upright, false);
    faces.computeBoundingBox();
    const size = faces.boundingBox!.getSize(new Vector3());
    expect([size.x, size.y, size.z]).toEqual([expect.closeTo(1.8), expect.closeTo(0.9), expect.closeTo(0.8)]);
  });

  it.each<[Orientation, number, number, number]>([
    [Orientation.LWH, 180, 80, 90], [Orientation.WLH, 80, 180, 90], [Orientation.LHW, 180, 90, 80],
    [Orientation.HLW, 90, 180, 80], [Orientation.WHL, 80, 90, 180], [Orientation.HWL, 90, 80, 180],
  ])('%s 방향으로 놓아도 정면 이미지는 가구의 긴 쪽 면에 좌우가 뒤집히지 않고 온다', (orientation, width, depth, height) => {
    const [part] = furnitureFaces('fridge', { x: 0, y: 0, z: 0, width, depth, height, orientation });
    const front = part.faces.find(face => face.image === 'front')!;
    const [origin, right, down] = front.frame.map(p => new Vector3(...p));
    expect(origin.distanceTo(right)).toBeCloseTo(180);
    expect(origin.distanceTo(down)).toBeCloseTo(90);
    expect(Math.max(...front.normal!)).toBe(1);
    const across = right.clone().sub(origin), up = origin.clone().sub(down);
    expect(across.cross(up).normalize().dot(new Vector3(...front.normal!))).toBeCloseTo(1);
  });

  it('가구 일부를 그린 면에는 이미지에서 같은 자리를 쓴다', () => {
    const parts = furnitureFaces('sofa', { x: 0, y: 0, z: 0, width: 220, depth: 90, height: 85, orientation: Orientation.LWH });
    for (const face of parts.flatMap(part => part.faces)) {
      const [origin, right, down] = face.frame.map(p => new Vector3(...p));
      face.corners.forEach((corner, i) => {
        const [u, v] = face.uvs[i];
        const onImage = origin.clone().addScaledVector(right.clone().sub(origin), u).addScaledVector(down.clone().sub(origin), v);
        expect(onImage.distanceTo(new Vector3(...corner))).toBeCloseTo(0);
      });
    }
  });
});
