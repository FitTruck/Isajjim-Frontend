export interface TruckPageState<T> {
  trucks: readonly T[];
  index: number;
}

export function truckPage<T>(state: TruckPageState<T>, trucks: readonly T[]) {
  const index = state.trucks === trucks ? state.index : 0;
  return {
    index,
    previous: index > 0,
    next: index < trucks.length - 1,
    caption: trucks.length > 1 ? `${index + 1}번 트럭 · 전체 ${trucks.length}대` : '',
  };
}
