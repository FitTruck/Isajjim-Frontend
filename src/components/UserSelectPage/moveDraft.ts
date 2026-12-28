import AsyncStorage from '@react-native-async-storage/async-storage';
import type { LocationInfo, RequestData } from '../../context/EstimateContext';
import { emptyLocation } from './moveDetails';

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

/** 이미 있는 값(서버 또는 이번 실행에서 입력한 값)을 우선하고, 없는 값만 저장된 값으로 채운다. */
export function mergeMoveDraft(current: RequestData, saved: MoveDraft): RequestData {
  const movingDate = current.movingDate ?? saved.movingDate;
  return {
    ...current,
    startLocation: current.startLocation?.address ? current.startLocation : saved.startLocation,
    endLocation: current.endLocation?.address ? current.endLocation : saved.endLocation,
    movingDate,
    movingTimes: current.movingTimes?.length || movingDate !== saved.movingDate ? current.movingTimes : saved.movingTimes,
  };
}
