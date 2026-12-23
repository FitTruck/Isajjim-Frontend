interface TouchTarget {
  dispatchEvent: (event: { type: 'pointerup'; pointerType: 'touch'; pointerId: number | string }) => unknown;
}

export function releaseTouches(target: TouchTarget, touches: readonly { identifier: number | string }[]): void {
  touches.forEach(({ identifier }) => target.dispatchEvent({ type: 'pointerup', pointerType: 'touch', pointerId: identifier }));
}
