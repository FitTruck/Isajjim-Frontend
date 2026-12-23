interface TouchTarget {
  dispatchEvent: (event: { type: 'pointerup'; pointerType: 'touch'; pointerId: number | string }) => unknown;
}

/**
 * 두 손가락 확대가 터치를 가져가면 OrbitControls는 손가락이 떨어졌다는 알림을 받지 못한다.
 * 남은 손가락을 다음 터치와 함께 계산하면 카메라 위치가 깨져 화면이 비므로 대신 알려 준다.
 */
export function releaseTouches(target: TouchTarget, touches: readonly { identifier: number | string }[]): void {
  touches.forEach(({ identifier }) => target.dispatchEvent({ type: 'pointerup', pointerType: 'touch', pointerId: identifier }));
}
