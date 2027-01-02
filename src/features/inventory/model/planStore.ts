import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_TRUCK_COSTS, LOADING_RULE_VERSION } from '../../../domain/bin-packing/constants';
import { BOX_SPEC_VERSION, type BoxType } from '../../../domain/packing/boxSpecs';
import { CATEGORY_SIZE_VERSION } from '../../../domain/packing/categorySizes';
import { PACKING_RULE_VERSION } from '../../../domain/packing/packSmallItems';
import { splitsBed, TRANSPORT_RULE_VERSION } from '../../../domain/packing/transport';
import { runInSlices } from '../../../domain/packing/steps';
import { type Entry, type LoadPlan, truckEstimateSteps } from '../../../domain/inventory/inventory';

/** 적재 계산에 들어가는 값. 이 값이 같으면 결과도 같다. */
export interface PlanInput {
  entries: readonly Entry[];
  boxType?: BoxType;
  modelVersion?: string;
  /** 업체에 보낸 차량. 있으면 이 차량에 맞춰 싣는 방법부터 찾는다. */
  sentTrucks?: LoadPlan['trucks'];
}

interface Job {
  plan: Promise<LoadPlan | undefined>;
  users: number;
  stopped: boolean;
}

const STORAGE_KEY = 'loadPlans';
const MAX_PLANS = 3;
const RULES = [
  LOADING_RULE_VERSION,
  BOX_SPEC_VERSION,
  PACKING_RULE_VERSION,
  TRANSPORT_RULE_VERSION,
  CATEGORY_SIZE_VERSION,
];

// 최근에 쓴 결과가 앞에 온다. 앱을 다시 켜도 계산을 되풀이하지 않도록 기기에도 저장한다.
let plans: readonly (readonly [key: string, plan: LoadPlan])[] = [];
let restoring: Promise<void> | undefined;
const jobs = new Map<string, Job>();

// 서버가 필드 순서나 빈 값을 다르게 보내도 같은 짐으로 본다.
const normalized = (_: string, value: unknown) =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(
        Object.entries(value)
          .filter(([, field]) => field != null)
          .sort(([a], [b]) => (a < b ? -1 : 1)),
      )
    : value;

export const planKey = ({ entries, boxType, modelVersion, sentTrucks }: PlanInput) =>
  JSON.stringify([RULES, entries, boxType, modelVersion, ...(sentTrucks ? [sentTrucks] : [])], normalized);

export const storedPlan = (key: string) => plans.find(([saved]) => saved === key)?.[1];

function restore() {
  restoring ??= AsyncStorage.getItem(STORAGE_KEY)
    .then(text => {
      const saved: unknown = JSON.parse(text ?? '[]');
      if (!Array.isArray(saved)) return;
      const current = saved.filter(([key]) => String(key).startsWith(`[${JSON.stringify(RULES)},`) && !storedPlan(key));
      plans = [...plans, ...current].slice(0, MAX_PLANS);
    })
    .catch(error => console.warn('[LoadPlan] 저장된 적재 결과를 읽지 못함', error));
  return restoring;
}

function store(key: string, plan: LoadPlan) {
  const latest: (typeof plans)[number] = [key, plan];
  plans = [latest, ...plans.filter(([saved]) => saved !== key)].slice(0, MAX_PLANS);
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(plans)).catch(error =>
    console.warn('[LoadPlan] 적재 결과를 저장하지 못함', error),
  );
}

const fleetKey = (trucks: LoadPlan['trucks']) =>
  trucks
    .map(({ type, quantity }) => `${type}:${quantity}`)
    .sort()
    .join();

export const carriedBy = ({ ready, trucks }: LoadPlan, sent: LoadPlan['trucks']) =>
  fleetKey(ready ? trucks : []) === fleetKey(sent);

// 보내지 않은 차종은 아주 비싸게 쳐서 고르지 않게 한다.
const costsFor = (sent: LoadPlan['trucks']) =>
  Object.fromEntries(
    Object.entries(DEFAULT_TRUCK_COSTS).map(([type, cost]) => [
      type,
      sent.some(truck => truck.type === type) ? cost : cost * 1000,
    ]),
  );

// 이전에 보낸 견적은 침대를 통째로 싣고 박스를 3단까지만 쌓은 차량으로 계산돼 있다.
const EARLIER_BOX_TOP_LOAD_G = 22000;
const withWholeBeds = (entries: PlanInput['entries']) =>
  entries.map(entry => (splitsBed(entry) ? { ...entry, transportChoice: 'WHOLE' as const } : entry));

async function calculate(key: string, { entries, boxType, modelVersion, sentTrucks }: PlanInput, job: Job) {
  await restore();
  const found = storedPlan(key);
  if (found) return found;
  const solve = (cargo: PlanInput['entries'], options: Parameters<typeof truckEstimateSteps>[3]) =>
    runInSlices(truckEstimateSteps(cargo, boxType, modelVersion, options), () => job.stopped);
  // 보낸 차량과 같은 결과가 나올 때까지 차례로 계산한다. 추천 기준이 바뀌기 전에 여러 대로 보낸 견적도 있다.
  const attempts: Parameters<typeof solve>[] = sentTrucks
    ? [
        [entries, { truckCosts: costsFor(sentTrucks) }],
        [withWholeBeds(entries), { boxTopLoadG: EARLIER_BOX_TOP_LOAD_G, keepSplit: true }],
        [withWholeBeds(entries), { boxTopLoadG: EARLIER_BOX_TOP_LOAD_G }],
        [withWholeBeds(entries), { boxTopLoadG: EARLIER_BOX_TOP_LOAD_G, truckCosts: costsFor(sentTrucks) }],
        [entries, {}],
      ]
    : [[entries, {}]];
  let plan: LoadPlan | undefined;
  for (const [cargo, options] of attempts) {
    plan = await solve(cargo, options);
    if (job.stopped || (plan && sentTrucks && carriedBy(plan, sentTrucks))) break;
  }
  if (plan && !job.stopped) store(key, plan);
  return plan;
}

function start(key: string, input: PlanInput) {
  // 화면을 나가도 계산은 이어서 저장해 두고, 다른 짐을 계산할 때만 멈춘다.
  for (const [other, job] of jobs) if (!job.users) stop(other, job);
  const job: Job = { users: 0, stopped: false, plan: Promise.resolve(undefined) };
  jobs.set(key, job);
  job.plan = calculate(key, input, job).finally(() => {
    if (jobs.get(key) === job) jobs.delete(key);
  });
  return job;
}

function stop(key: string, job: Job) {
  job.stopped = true;
  jobs.delete(key);
}

/** 저장된 결과를 찾고 없으면 계산한다. 같은 짐을 이미 계산하고 있으면 그 결과를 함께 기다린다. */
export function requestPlan(key: string, input: PlanInput) {
  const job = jobs.get(key) ?? start(key, input);
  job.users += 1;
  let released = false;
  return {
    plan: job.plan,
    release: () => {
      if (!released) job.users -= 1;
      released = true;
    },
  };
}

/** 탈퇴한 계정의 이삿짐을 기기에 남기지 않는다. */
export async function clearPlans() {
  for (const [key, job] of jobs) stop(key, job);
  await restore();
  plans = [];
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    console.warn('[LoadPlan] 저장된 적재 결과를 지우지 못함');
  }
}
