const TURN_MS = 5000;
const FADE_MS = 450;
const LIT_MS = 250;
const DARK_MS = 650;

/** 앞(-z)으로 굴러가는 방향의 각도. 5초에 한 바퀴 돈다. */
export const wheelAngle = (elapsed: number) => -((elapsed % TURN_MS) / TURN_MS) * 2 * Math.PI;

const smooth = (t: number) => t * t * (3 - 2 * t);

/** 뒤쪽 등의 밝기(0~1). 켜졌다가 잠시 머문 뒤 꺼진다. */
export function lampGlow(elapsed: number) {
  const t = elapsed % (2 * FADE_MS + LIT_MS + DARK_MS);
  if (t < FADE_MS) return smooth(t / FADE_MS);
  if (t < FADE_MS + LIT_MS) return 1;
  return smooth(Math.max(0, 1 - (t - FADE_MS - LIT_MS) / FADE_MS));
}
