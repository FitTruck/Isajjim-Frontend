import { Orientation } from './types';

export const UPRIGHT: readonly Orientation[] = [Orientation.LWH, Orientation.WLH];

interface Axes<T> {
  width: T;
  depth: T;
  height: T;
}

export function rotatedSize<T>({ width, depth, height }: Axes<T>, orientation: Orientation): Axes<T> {
  switch (orientation) {
    case Orientation.LWH: return { width, depth, height };
    case Orientation.LHW: return { width, depth: height, height: depth };
    case Orientation.WLH: return { width: depth, depth: width, height };
    case Orientation.WHL: return { width: depth, depth: height, height: width };
    case Orientation.HLW: return { width: height, depth: width, height: depth };
    case Orientation.HWL: return { width: height, depth, height: width };
  }
}
