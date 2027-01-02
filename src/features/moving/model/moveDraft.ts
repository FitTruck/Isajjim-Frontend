import AsyncStorage from '@react-native-async-storage/async-storage';
import type { LocationInfo, RequestData } from '../../../domain/estimate/request';
import { emptyLocation } from '../../../domain/moving/moveDetails';

export type MoveDraft = Pick<RequestData, 'startLocation' | 'endLocation' | 'movingDate' | 'movingTimes'>;

const key = (owner: number, estimateId: number) => `moveDraft:${owner}:${estimateId}`;

function readLocation(value: unknown): LocationInfo | undefined {
  if (!value || typeof value !== 'object' || !('address' in value) || typeof value.address !== 'string') return;
  return { ...emptyLocation, ...value, address: value.address };
}

export async function loadMoveDraft(owner: number | null, estimateId: number): Promise<MoveDraft> {
  if (owner == null) return {};
  try {
    const saved = JSON.parse(await AsyncStorage.getItem(key(owner, estimateId)) ?? '{}');
    return {
      startLocation: readLocation(saved.startLocation),
      endLocation: readLocation(saved.endLocation),
      movingDate: typeof saved.movingDate === 'string' ? saved.movingDate : null,
      movingTimes: Array.isArray(saved.movingTimes) ? saved.movingTimes.filter((slot: unknown) => typeof slot === 'string') : [],
    };
  } catch {
    return {};
  }
}

export async function saveMoveDraft(owner: number | null, estimateId: number, draft: MoveDraft) {
  if (owner == null) throw new Error('로그인한 계정이 없어 이사 정보를 저장할 수 없음');
  const { startLocation, endLocation, movingDate, movingTimes } = draft;
  await AsyncStorage.setItem(key(owner, estimateId), JSON.stringify({ startLocation, endLocation, movingDate, movingTimes }));
}

// 지우지 못해도 견적 번호가 달라 다른 견적에는 쓰이지 않는다.
export async function clearMoveDraft(owner: number | null, estimateId: number) {
  if (owner == null) return;
  try { await AsyncStorage.removeItem(key(owner, estimateId)); } catch { /* 위 설명 참고 */ }
}

/** 탈퇴한 계정이 입력하던 주소를 기기에 남기지 않는다. */
export async function clearAllMoveDrafts(owner: number | null) {
  if (owner == null) return;
  try {
    const keys = await AsyncStorage.getAllKeys();
    await AsyncStorage.multiRemove(keys.filter(name => name.startsWith(`moveDraft:${owner}:`)));
  } catch {
    console.warn('[MoveDraft] 저장된 이사 정보를 지우지 못함');
  }
}

/** 사진을 다시 제출해 견적 번호가 바뀌었을 때 입력값을 새 견적으로 옮긴다. */
export async function transferMoveDraft(owner: number | null, from: number, to: number) {
  if (owner == null || from === to) return;
  try {
    const saved = await AsyncStorage.getItem(key(owner, from));
    if (saved === null) return;
    await AsyncStorage.setItem(key(owner, to), saved);
    await AsyncStorage.removeItem(key(owner, from));
  } catch { /* 입력값은 메모리에도 있고, 주소 화면을 나갈 때 다시 저장한다. */ }
}

/**
 * 이번 실행에서 입력한 값, 이 기기에 저장한 값, 서버 값 순으로 쓴다.
 * 요청하면 저장값을 지우므로, 남아 있는 저장값은 서버에 있는 지난 요청보다 나중에 고친 내용이다.
 */
export function mergeMoveDraft(current: RequestData, saved: MoveDraft): RequestData {
  // 시간은 서버에 없고 주소 화면을 나갈 때 항상 채워지므로, 없으면 아직 서버 값 그대로다.
  const [first, second]: MoveDraft[] = current.movingTimes ? [current, saved] : [saved, current];
  const movingDate = first.movingDate ?? second.movingDate;
  return {
    ...current,
    startLocation: first.startLocation?.address ? first.startLocation : second.startLocation,
    endLocation: first.endLocation?.address ? first.endLocation : second.endLocation,
    movingDate,
    movingTimes: first.movingTimes?.length || movingDate !== second.movingDate ? first.movingTimes : second.movingTimes,
  };
}
