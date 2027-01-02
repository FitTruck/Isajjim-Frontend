type TouchEvent = { type: string; pointerType?: string; pointerId: number | string };

interface Canvas {
  addEventListener: (type: string, listener: (event: any) => void) => void;
  removeEventListener: (type: string, listener: (event: any) => void) => void;
  dispatchEvent: (event: any) => unknown;
}

/**
 * 확대, 뒤로 가기 동작, 알림 등이 터치를 가져가면 캔버스에는 손을 뗐다는 신호가 오지 않는다.
 * 회전 조작이 그 손가락을 계속 세면 다음 드래그를 두 손가락으로 보고 움직이지 않으므로 대신 떼 준다.
 */
export function releaseLostTouches(canvas: Canvas): () => void {
  const held = new Set<TouchEvent['pointerId']>();
  const listeners: Record<string, (event: TouchEvent) => void> = {
    pointerdown: ({ pointerId }) => { held.add(pointerId); },
    pointerup: ({ pointerId }) => { held.delete(pointerId); },
    lostpointercapture: () => {
      [...held].forEach(pointerId => canvas.dispatchEvent({ type: 'pointerup', pointerType: 'touch', pointerId }));
    },
  };
  Object.entries(listeners).forEach(([type, listener]) => canvas.addEventListener(type, listener));
  return () => Object.entries(listeners).forEach(([type, listener]) => canvas.removeEventListener(type, listener));
}
