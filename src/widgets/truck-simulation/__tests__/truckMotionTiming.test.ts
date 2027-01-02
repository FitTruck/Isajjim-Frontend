import { describe, expect, it } from '@jest/globals';
import { lampGlow, wheelAngle } from '../truckMotionTiming';

describe('홈 트럭의 움직임', () => {
  it('바퀴는 앞으로 구르며 5초에 한 바퀴 돈다', () => {
    expect(wheelAngle(1250)).toBeCloseTo(-Math.PI / 2);
    expect(wheelAngle(5000)).toBeCloseTo(0);
  });

  it('멈춰 있으면 등이 꺼져 있고, 켜졌다가 다시 꺼진다', () => {
    expect(lampGlow(0)).toBe(0);
    expect(lampGlow(225)).toBeCloseTo(0.5);
    expect(lampGlow(600)).toBe(1);
    expect(lampGlow(1500)).toBe(0);
    expect(lampGlow(1800)).toBe(0);
  });
});
