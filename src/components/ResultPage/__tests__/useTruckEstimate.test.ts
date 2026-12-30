import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { Entry, LoadPlan } from '../inventory';

type Effect = () => void | (() => void);
const mockStates: unknown[] = [];
const mockMemos: { deps: readonly unknown[]; value: unknown }[] = [];
let mockStateIndex = 0, mockMemoIndex = 0, mockEffect: Effect | undefined;
const mockEstimate = jest.fn((entries: readonly Entry[]) => ({ belongings: entries }) as unknown as LoadPlan);

jest.mock('../inventory', () => ({ truckEstimate: (entries: readonly Entry[]) => mockEstimate(entries) }));
jest.mock('react', () => ({
  useState: (initial: unknown) => {
    const at = mockStateIndex++;
    if (!(at in mockStates)) mockStates[at] = initial;
    return [mockStates[at], (value: unknown) => { mockStates[at] = value; }];
  },
  useMemo: (make: () => unknown, deps: readonly unknown[]) => {
    const at = mockMemoIndex++;
    const old = mockMemos[at];
    if (!old || deps.some((dep, i) => dep !== old.deps[i])) mockMemos[at] = { deps, value: make() };
    return mockMemos[at].value;
  },
  useRef: (current: unknown) => {
    const at = mockStateIndex++;
    return mockStates[at] ??= { current };
  },
  useEffect: (effect: Effect) => { mockEffect = effect; },
}));

const { useTruckEstimate } = require('../useTruckEstimate') as typeof import('../useTruckEstimate');

let cleanup: void | (() => void);
function render(source: Parameters<typeof useTruckEstimate>[0]) {
  mockStateIndex = mockMemoIndex = 0;
  // 훅을 컴포넌트 밖에서 직접 불러 검사한다.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const result = useTruckEstimate(source);
  cleanup?.();
  cleanup = mockEffect?.();
  return result;
}

const first: Entry[] = [{ furnitureId: 1, label: 'SOFA', quantity: 1 }];
const second: Entry[] = [{ furnitureId: 1, label: 'SOFA', quantity: 2 }];

describe('트럭 계산 중 안내', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    global.requestAnimationFrame = callback => setTimeout(() => callback(0), 16) as unknown as number;
    global.cancelAnimationFrame = id => clearTimeout(id);
    mockStates.length = mockMemos.length = 0;
    cleanup = undefined;
    mockEstimate.mockClear();
  });
  afterEach(() => { jest.useRealTimers(); });

  it('화면을 그리는 동안에는 계산하지 않고 안내를 먼저 띄운다', () => {
    expect(render({ enabled: true, entries: first })).toEqual({ estimate: null, calculating: true });
    expect(mockEstimate).not.toHaveBeenCalled();
    jest.runAllTimers();
    expect(render({ enabled: true, entries: first })).toEqual({ estimate: { belongings: first }, calculating: false });
    expect(mockEstimate).toHaveBeenCalledTimes(1);
  });

  it('짐을 바꾸면 직전 견적을 계산 중으로 표시하고 마지막 입력만 계산한다', () => {
    render({ enabled: true, entries: first });
    jest.runAllTimers();
    render({ enabled: true, entries: first });
    expect(render({ enabled: true, entries: second })).toEqual({ estimate: { belongings: first }, calculating: true });
    const third = [...second];
    render({ enabled: true, entries: third });
    jest.runAllTimers();
    expect(render({ enabled: true, entries: third })).toEqual({ estimate: { belongings: third }, calculating: false });
    expect(mockEstimate).toHaveBeenCalledTimes(2);
  });

  it('저장한 견적을 이어서 고치면 계산하는 동안 저장한 견적을 그대로 보여 준다', () => {
    const saved = { belongings: first } as unknown as LoadPlan;
    render({ enabled: true, saved, entries: first });
    expect(render({ enabled: true, entries: second })).toEqual({ estimate: saved, calculating: true });
    jest.runAllTimers();
    expect(render({ enabled: true, entries: second })).toEqual({ estimate: { belongings: second }, calculating: false });
  });

  it('저장한 견적이 있거나 검토 화면이 아니면 계산하지 않는다', () => {
    const saved = { belongings: first } as unknown as LoadPlan;
    expect(render({ enabled: true, saved, entries: first })).toEqual({ estimate: saved, calculating: false });
    expect(render({ enabled: false, entries: first })).toEqual({ estimate: null, calculating: false });
    jest.runAllTimers();
    expect(mockEstimate).not.toHaveBeenCalled();
  });
});
