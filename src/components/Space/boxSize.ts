import { BOX_SPECS, BOX_TYPES } from '../../packing/boxSpecs';
import type { Placement } from './furnitureShapes';

const SAME_MM = 1;

/** 바닥 크기(mm)가 같은 규격 박스 */
export function boxTypeOf(width: number, depth: number) {
  const [long, short] = [Math.max(width, depth), Math.min(width, depth)];
  return BOX_TYPES.find(type => {
    const { outerMm } = BOX_SPECS[type];
    return Math.abs(outerMm.width - long) < SAME_MM && Math.abs(outerMm.depth - short) < SAME_MM;
  });
}

/**
 * 잎이 박스 위로 나온 화분은 잎까지 더한 높이로 싣는다.
 * 잎은 그리지 않고 박스를 규격 크기로만 그리도록 규격 높이를 알려 준다. 위로 나온 것이 없으면 null이다.
 */
export function boxBody({ width, depth, height }: Pick<Placement, 'width' | 'depth' | 'height'>) {
  const type = boxTypeOf(width * 10, depth * 10);
  const body = type && BOX_SPECS[type].outerMm.height / 10;
  return body && height > body + SAME_MM / 10 ? body : null;
}
