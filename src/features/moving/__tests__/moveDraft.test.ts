import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { RequestData } from '../../estimate/model/EstimateContext';

const mockStore = new Map<string, string>();
let mockBroken = false;
const mockUse = <T,>(run: () => T) => async () => {
  if (mockBroken) throw new Error('storage unavailable');
  return run();
};
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: (key: string) => mockUse(() => mockStore.get(key) ?? null)(),
    setItem: (key: string, value: string) => mockUse(() => { mockStore.set(key, value); })(),
    removeItem: (key: string) => mockUse(() => { mockStore.delete(key); })(),
    getAllKeys: mockUse(() => [...mockStore.keys()]),
    multiRemove: (keys: string[]) => mockUse(() => keys.forEach(key => mockStore.delete(key)))(),
  },
}));

jest.mock('../../../shared/api/axiosInstance', () => ({ __esModule: true, default: {} }));

const { clearAllMoveDrafts, clearMoveDraft, loadMoveDraft, mergeMoveDraft, saveMoveDraft, transferMoveDraft } = require('../model/moveDraft');
const { emptyLocation } = require('../../../domain/moving/moveDetails');
const { resumeData } = require('../../estimate/lib/moves');

const start = { ...emptyLocation, address: '역삼로 1', detailAddress: '101호', floorNumber: '3', floor: 'FL_3' };
const draft = { startLocation: start, endLocation: emptyLocation, movingDate: '2027-01-05', movingTimes: ['오전 9시'] };
const analyzed: RequestData = { estimateId: 7, analysisResult: { data: { images: [] } } };

describe('작성 중인 이사 정보 저장', () => {
  beforeEach(() => {
    mockStore.clear();
    mockBroken = false;
  });

  it('도착지를 입력하기 전에 종료해도 같은 견적을 이어 쓰면 입력한 값이 돌아온다', async () => {
    await saveMoveDraft(1, 7, draft);
    const resumed = mergeMoveDraft(analyzed, await loadMoveDraft(1, 7));
    expect(resumed).toMatchObject({ ...analyzed, startLocation: start, movingDate: '2027-01-05', movingTimes: ['오전 9시'] });
    expect(resumed.endLocation?.address ?? null).toBeNull();
  });

  it('탈퇴하면 그 계정의 입력값만 모두 지운다', async () => {
    await saveMoveDraft(1, 7, draft);
    await saveMoveDraft(1, 8, draft);
    await saveMoveDraft(12, 7, draft);
    await clearAllMoveDrafts(1);
    expect([...mockStore.keys()]).toEqual(['moveDraft:12:7']);
  });

  it('다른 견적과 다른 계정에는 불러오지 않는다', async () => {
    await saveMoveDraft(1, 7, draft);
    for (const saved of [await loadMoveDraft(1, 8), await loadMoveDraft(2, 7), await loadMoveDraft(null, 7)]) {
      const resumed = mergeMoveDraft({ estimateId: 8 }, saved);
      expect(resumed.startLocation).toBeUndefined();
      expect(resumed.movingDate ?? null).toBeNull();
      expect(resumed.movingTimes ?? []).toEqual([]);
    }
  });

  it('주소와 일정만 저장하고 사진과 분석 결과는 저장하지 않는다', async () => {
    await saveMoveDraft(1, 7, { ...draft, ...analyzed, images: [{ localUri: 'file://room.jpg' }] });
    const [saved] = [...mockStore.values()];
    expect(Object.keys(JSON.parse(saved)).sort()).toEqual(['endLocation', 'movingDate', 'movingTimes', 'startLocation']);
  });

  it('취소한 견적을 고치다 앱을 껐다 켜면 서버의 지난 요청보다 고친 내용을 먼저 쓴다', async () => {
    const estimate = {
      estimateId: 7, images: [], preferredMovingDate: '2027-02-01',
      startLocation: { ...start, address: '서버로 1' }, endLocation: { ...start, address: '서버로 2' },
    };
    const server = resumeData(estimate, null);
    expect(mergeMoveDraft(server, await loadMoveDraft(1, 7))).toMatchObject({
      startLocation: { address: '서버로 1' }, endLocation: { address: '서버로 2' }, movingDate: '2027-02-01',
    });
    await saveMoveDraft(1, 7, draft);
    expect(mergeMoveDraft(server, await loadMoveDraft(1, 7))).toMatchObject({
      startLocation: start, endLocation: { address: '서버로 2' }, movingDate: '2027-01-05', movingTimes: ['오전 9시'],
    });
  });

  it('이번 실행에서 입력한 값은 저장값으로 덮지 않고, 시간은 날짜가 같을 때만 채운다', async () => {
    await saveMoveDraft(1, 7, draft);
    const saved = await loadMoveDraft(1, 7);
    const typed = { ...analyzed, startLocation: { ...start, address: '입력로 1' }, movingDate: '2027-01-05', movingTimes: [] };
    expect(mergeMoveDraft(typed, saved)).toMatchObject({
      startLocation: { address: '입력로 1' }, movingDate: '2027-01-05', movingTimes: ['오전 9시'],
    });
    const moved = mergeMoveDraft({ ...typed, movingDate: '2027-02-01' }, saved);
    expect(moved.movingDate).toBe('2027-02-01');
    expect(moved.movingTimes).toEqual([]);
  });

  it('사진을 다시 제출하면 새 견적으로 옮기고, 견적을 요청하면 지운다', async () => {
    await saveMoveDraft(1, 7, draft);
    await transferMoveDraft(1, 7, 9);
    expect((await loadMoveDraft(1, 7)).startLocation).toBeUndefined();
    expect((await loadMoveDraft(1, 9)).startLocation).toEqual(start);
    await clearMoveDraft(1, 9);
    expect(mockStore.size).toBe(0);
  });

  it('저장하지 못하면 저장한 척하지 않고 오류를 알린다', async () => {
    await expect(saveMoveDraft(null, 7, draft)).rejects.toThrow();
    mockBroken = true;
    await expect(saveMoveDraft(1, 7, draft)).rejects.toThrow('storage unavailable');
  });

  it('저장값이 깨졌거나 읽지 못하면 빈 값으로 시작한다', async () => {
    for (const broken of ['{oops', 'null', '{"startLocation":"서울","movingDate":3,"movingTimes":[1]}']) {
      mockStore.set('moveDraft:1:7', broken);
      const saved = await loadMoveDraft(1, 7);
      expect(mergeMoveDraft(analyzed, saved).startLocation).toBeUndefined();
      expect(saved.movingDate ?? null).toBeNull();
      expect(saved.movingTimes ?? []).toEqual([]);
    }
    mockBroken = true;
    expect(await loadMoveDraft(1, 7)).toEqual({});
  });
});
