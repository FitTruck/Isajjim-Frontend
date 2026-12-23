export interface TruckPageState<T> {
  trucks: readonly T[];
  index: number;
}

// 예상 적재 모습 상자에서 지금 보여 줄 트럭.
// 박스 규격이나 운반 방식을 바꿔 적재를 다시 계산하면 트럭 구성이 달라지므로 첫 번째 트럭부터 보여 준다.
export function truckPage<T>(state: TruckPageState<T>, trucks: readonly T[]) {
  const index = state.trucks === trucks ? state.index : 0;
  return {
    index,
    previous: index > 0,
    next: index < trucks.length - 1,
    caption: trucks.length > 1 ? `${index + 1}번 트럭 · 전체 ${trucks.length}대` : '',
  };
}
