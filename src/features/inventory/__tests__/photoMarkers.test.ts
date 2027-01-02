import { describe, expect, it } from '@jest/globals';
import { photoMarkers } from '../lib/photoMarkers';
import { rowsFor } from '../../../domain/inventory/inventory';

const crowded = rowsFor([
  [170, 160], [139, 139], [211, 139], [237, 142], [247, 141], [136, 168],
].map(([centerX, centerY], index) => ({
  furnitureId: index + 1, centerX, centerY, quantity: 1, label: index === 0 ? 'SOFA' : 'CUSHION',
})), false);
const frame = { width: 358, height: 477, sourceWidth: 358, sourceHeight: 477 };

describe('한곳에 모인 여러 물건의 사진 표시', () => {
  it('이름표가 겹칠 때는 번호로 구분하고 모든 표시가 화면 안에 남는다', () => {
    const marks = photoMarkers(crowded, frame, null);
    expect(marks).toHaveLength(6);
    expect(marks.some(m => !m.showName)).toBe(true);
    for (const a of marks) {
      expect(a.left).toBeGreaterThanOrEqual(0);
      expect(a.left + a.width).toBeLessThanOrEqual(frame.width);
      for (const b of marks) {
        if (a === b) continue;
        const touches = a.left + a.width > b.left && b.left + b.width > a.left && Math.abs(a.top - b.top) < 24;
        expect(touches).toBe(false);
      }
    }
  });

  it('목록에서 선택한 물건 이름만 원래 위치에 보이고 원본 좌표는 바뀌지 않는다', () => {
    const marks = photoMarkers(crowded, frame, 5);
    const labels = marks.filter(m => m.showName);
    expect(labels).toHaveLength(1);
    expect(labels[0].row.number).toBe(5);
    expect(labels[0].top).toBe(129);
    expect(labels[0].left + labels[0].width / 2).toBe(247);
    expect(crowded[4].entries[0].centerX).toBe(247);
  });

  it('가로 사진의 위아래 여백을 반영하고 좌표가 없는 항목은 건너뛴다', () => {
    const rows = rowsFor([
      { furnitureId: 1, quantity: 1, label: 'SOFA', centerX: 400, centerY: 100 },
      { furnitureId: 2, quantity: 1, label: 'CHAIR' },
    ], false);
    const marks = photoMarkers(rows, { width: 300, height: 400, sourceWidth: 800, sourceHeight: 400 }, null);
    expect(marks).toHaveLength(1);
    expect(marks[0].top).toBeCloseTo(150.5);
    expect(marks[0].left + marks[0].width / 2).toBe(150);
  });
});
