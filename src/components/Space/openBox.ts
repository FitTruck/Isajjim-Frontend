import { BOX_SPECS } from '../../packing/boxSpecs';
import type { Placement } from './furnitureShapes';

const SAME_CM = 0.1;
/** 뚜껑을 연 박스의 안쪽 색 */
export const BOX_INSIDE = '#7A5630';

/**
 * 잎이 박스 위로 나온 화분은 잎까지 더한 높이로 싣는다.
 * 박스 크기가 제각각으로 보이지 않도록 규격 높이를 알려 준다. 위로 나온 것이 없으면 null이다.
 */
export function openBoxBody({ width, depth, height }: Pick<Placement, 'width' | 'depth' | 'height'>) {
  const [long, short] = [Math.max(width, depth), Math.min(width, depth)];
  const spec = Object.values(BOX_SPECS).find(
    ({ outerMm }) => Math.abs(outerMm.width / 10 - long) < SAME_CM && Math.abs(outerMm.depth / 10 - short) < SAME_CM,
  );
  const body = spec && spec.outerMm.height / 10;
  return body && height > body + SAME_CM ? body : null;
}
