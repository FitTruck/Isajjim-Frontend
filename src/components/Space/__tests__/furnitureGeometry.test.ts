import { describe, expect, it } from '@jest/globals';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { Vector3 } from 'three';
import { Orientation } from '../../../binPacking/types';
import { furnitureTranslations } from '../../../utils/Translator';
import { furnitureFaces } from '../furnitureFaces';
import { buildModel } from '../furnitureGeometry';
import { FURNITURE_KINDS, type FurnitureKind, kindOf } from '../furnitureKinds';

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
  const box = { x: 0, y: 10, z: 0, orientation: Orientation.LWH };

  it.each([[55, 40, 35], [40, 55, 35], [48, 38, 34]])('%s×%s 박스는 규격 크기로 그리고 화분은 그 위로 나온 만큼만 그린다', (width, depth, body) => {
    const height = body + 11;
    const [drawn, ...plant] = furnitureFaces('danplaBox', { ...box, width, depth, height });
    expect([drawn.y0, drawn.y1]).toEqual([10, expect.closeTo(10 + body)]);
    expect(drawn.faces.some(face => face.image === 'top')).toBe(false);
    expect(Math.min(...plant.map(part => part.y0))).toBeCloseTo(10 + body);
    expect(Math.max(...plant.map(part => part.y1))).toBeCloseTo(10 + height);
    for (const part of plant) {
      expect(part.x0).toBeGreaterThan(-width / 2);
      expect(part.x1).toBeLessThan(width / 2);
      expect(part.z0).toBeGreaterThan(-depth / 2);
      expect(part.z1).toBeLessThan(depth / 2);
    }
  });

  it('위로 나온 것이 없으면 뚜껑을 닫은 박스 하나로 그린다', () => {
    const parts = furnitureFaces('danplaBox', { ...box, width: 55, depth: 40, height: 35 });
    expect(parts).toHaveLength(1);
    expect(parts[0].faces.some(face => face.image === 'top')).toBe(true);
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
