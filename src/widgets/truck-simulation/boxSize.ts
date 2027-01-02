import { BOX_SPECS, BOX_TYPES } from '../../domain/packing/boxSpecs';

const SAME_MM = 1;

/** 바닥 크기(mm)가 같은 규격 박스 */
export function boxTypeOf(width: number, depth: number) {
  const [long, short] = [Math.max(width, depth), Math.min(width, depth)];
  return BOX_TYPES.find(type => {
    const { outerMm } = BOX_SPECS[type];
    return Math.abs(outerMm.width - long) < SAME_MM && Math.abs(outerMm.depth - short) < SAME_MM;
  });
}
