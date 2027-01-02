import { describe, expect, it } from '@jest/globals';
import { truckPage } from '../truckPage';

const trucks = ['1ton', '2.5ton', '5ton'];

describe('예상 적재 모습에서 트럭 넘겨 보기', () => {
  it('처음에는 첫 번째 트럭과 다음 버튼만 보여 준다', () => {
    expect(truckPage({ trucks, index: 0 }, trucks))
      .toEqual({ index: 0, previous: false, next: true, caption: '1번 트럭 · 전체 3대' });
  });

  it('가운데 트럭에서는 양쪽 버튼을 모두 보여 준다', () => {
    expect(truckPage({ trucks, index: 1 }, trucks))
      .toEqual({ index: 1, previous: true, next: true, caption: '2번 트럭 · 전체 3대' });
  });

  it('마지막 트럭에서는 이전 버튼만 보여 준다', () => {
    expect(truckPage({ trucks, index: 2 }, trucks))
      .toEqual({ index: 2, previous: true, next: false, caption: '3번 트럭 · 전체 3대' });
  });

  it('트럭이 1대면 버튼과 안내 문구를 두지 않는다', () => {
    const one = ['1ton'];
    expect(truckPage({ trucks: one, index: 0 }, one))
      .toEqual({ index: 0, previous: false, next: false, caption: '' });
  });

  it('적재를 다시 계산하면 첫 번째 트럭으로 돌아간다', () => {
    const recalculated = ['2.5ton', '5ton'];
    expect(truckPage({ trucks, index: 2 }, recalculated))
      .toEqual({ index: 0, previous: false, next: true, caption: '1번 트럭 · 전체 2대' });
  });
});
