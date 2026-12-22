import type { BoxType } from '../../src/packing/boxSpecs';

export const CSV_HEADER = 'source,split,home_id,set_ids,view_id,category,box_type,actual_boxes,expected_boxes';
export const categories = { clothes: '옷', books: '책', dishes: '식기', home: '집 전체' } as const;
export const boxNames = { DAN_PLASTIC_BOX_5: '단프라 5호', BOX_5: '우체국 5호' } as const satisfies Record<BoxType, string>;
const splits = ['train', 'calibration', 'test'] as const;
const sources = ['measured', 'synthetic', 'example'] as const;

interface StudyRow {
  source: typeof sources[number];
  split: typeof splits[number];
  home: string;
  sets: string[];
  view: string;
  category: keyof typeof categories;
  box: BoxType;
  actual: number;
  expected: number | null;
  amountMicro: number | null;
}

interface Home {
  id: string;
  actual: number;
  expected: number[];
  amounts: number[];
  missing: number;
  split: StudyRow['split'];
}

// 한 칸에는 식별자나 정수만 들어간다. 스프레드시트의 셀 따옴표는 허용하고, 수식과 여러 줄은 거부한다.
export function parseStudy(csv: string): StudyRow[] {
  const lines = csv.replace(/^\uFEFF/, '').split(/\r\n?|\n/);
  const cells = (line: string) => line.split(',').map(v => v.trim().replace(/^"([^"]*)"$/, '$1').trim());
  const header = cells(lines[0]).join(',');
  const fractional = header === CSV_HEADER + ',expected_amount';
  if (header !== CSV_HEADER && !fractional) throw new Error('첫 줄의 열 이름과 순서를 CSV 양식과 맞춰 주세요.');
  const homes = new Map<string, string>();
  const sets = new Map<string, string>();
  const groups = new Map<string, StudyRow>();
  const content = new Map<string, string>();
  const views = new Set<string>();
  const rows: StudyRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const fail = (message: string): never => { throw new Error(`${i + 1}행 · ${message}`); };
    const id = (raw: string) => {
      const value = raw.normalize('NFC').trim().toLowerCase();
      if (!/^[a-z0-9가-힣][a-z0-9가-힣_.-]{0,63}$/.test(value)) fail('집, 세트, 구도 ID는 짧은 익명 코드로 적어 주세요.');
      return value;
    };
    const count = (value: string) => {
      if (!/^\d{1,9}$/.test(value)) fail('박스 수는 0 이상의 아홉 자리 이내 정수여야 합니다.');
      return Number(value);
    };
    const choose = <T extends string>(value: string, options: readonly T[], name: string): T => {
      return options.find(key => key === value) ?? fail(`${name} 값은 ${options.join(', ')} 중 하나여야 합니다.`);
    };
    const values = cells(lines[i]);
    if (values.length !== (fractional ? 10 : 9)) fail('쉼표로 구분한 열 수를 확인해 주세요.');
    const [source, split, home, ids, view, category, box, actual, expected, amount] = values;
    const row: StudyRow = {
      source: choose(source, sources, '자료 종류'),
      split: choose(split, splits, '자료 구분'),
      home: id(home), sets: ids.split('|').map(id).sort(), view: id(view),
      category: choose(category, Object.keys(categories) as StudyRow['category'][], '품목'),
      box: choose(box, Object.keys(boxNames) as BoxType[], '박스 규격'),
      actual: count(actual), expected: expected === '' ? null : count(expected), amountMicro: null,
    };
    if (fractional && (amount !== '' || row.expected !== null)) {
      if (!/^\d{1,9}(\.\d{1,6})?$/.test(amount)) fail('올림 전 분량은 음이 아닌 소수 여섯 자리까지 적어 주세요.');
      row.amountMicro = Math.round(Number(amount) * 1e6);
      if (Math.ceil(row.amountMicro / 1e6) !== row.expected) fail('올림 전 분량과 예상 사용량이 일치하지 않습니다.');
    }
    if (rows.length && rows[0].source !== row.source) fail('실측, 합성, 연습 자료를 한 파일에 혼합할 수 없습니다.');
    if (homes.has(row.home) && homes.get(row.home) !== split) fail('같은 집이 학습·보정·시험에 겹칩니다.');
    homes.set(row.home, split);
    if (row.sets.length !== new Set(row.sets).size) fail('세트 ID가 반복됩니다.');
    for (const set of row.sets) {
      if (sets.has(set) && sets.get(set) !== row.home) fail('같은 실물 세트가 다른 집에 있습니다.');
      sets.set(set, row.home);
    }
    const key = row.home + '/' + category;
    const signature = row.sets.join('|');
    if (content.has(key) && content.get(key) !== signature) fail('같은 집·품목의 실물 세트가 다릅니다.');
    content.set(key, signature);
    const group = key + '/' + box;
    const previous = groups.get(group);
    if (previous && previous.actual !== row.actual) fail('같은 집·품목·규격의 실제 박스 수가 다릅니다.');
    groups.set(group, row);
    const photo = group + '/' + row.view;
    if (views.has(photo)) fail('같은 구도가 중복됐습니다.');
    views.add(photo);
    rows.push(row);
  }
  if (!rows.length) throw new Error('기록이 비어 있습니다. 제목 행 아래에 포장 기록을 추가해 주세요.');
  return rows;
}

export type Target = 1 | 5 | 10;

// 시험 결과를 설명하는 비교다. 이 결과로 보정 수치나 주문 수량을 변경하지 않는다.
export function lowestObserved<T extends { meanReserve: number; shortRate: number }>(choices: T[], target: Target) {
  let lowest: T | null = null;
  for (const option of choices) {
    if (option.shortRate > target / 100) continue;
    if (!lowest || option.meanReserve < lowest.meanReserve - 1e-10) lowest = option;
  }
  return lowest;
}

// 합성 자료를 한 화면에 넣기 전에 학습·보정 기록과 시험 집 분리를 파일 사이에서도 확인한다.
export function checkCohorts(cohorts: StudyRow[][]) {
  const homes = new Map<string, number>();
  const sets = new Map<string, number>();
  let previous: string | undefined;
  cohorts.forEach((rows, index) => {
    const signature = rows.filter(r => r.split !== 'test').map(r => JSON.stringify(r)).sort().join('\n');
    if (previous !== undefined && signature !== previous) throw new Error('시험 간 학습·보정 기록이 달라졌습니다.');
    previous = signature;
    for (const row of rows) {
      if (row.split !== 'test') continue;
      if (homes.has(row.home) && homes.get(row.home) !== index) throw new Error('다른 파일과 시험 집이 겹칩니다.');
      homes.set(row.home, index);
      for (const set of row.sets) {
        if (sets.has(set) && sets.get(set) !== index) throw new Error('다른 파일과 시험 세트가 겹칩니다.');
        sets.set(set, index);
      }
    }
  });
}

// 보정 집에서 목표 이하로 부족한 최소 정수 여분. 1건의 차이도 목표보다 크면 산출을 보류한다.
export function reserveFor(scores: readonly number[], target: Target): number | null {
  if (scores.length * target < 100) return null;
  const allowed = Math.floor(scores.length * target / 100);
  return Math.max(0, [...scores].sort((a, b) => b - a)[allowed]);
}

// 비교용 단측 순서통계량. 보정 표본 바깥의 순위는 계산하지 않는다.
export function correctedReserve(scores: readonly number[], target: Target): number | null {
  const k = Math.ceil((scores.length + 1) * (100 - target) / 100);
  return k > scores.length ? null : Math.max(0, [...scores].sort((a, b) => a - b)[k - 1]);
}

// P(Binomial(n,p) ≤ short) = 0.05를 만족하는 단측 Clopper–Pearson 상한.
// 이항계수를 로그로 구하고 가장 큰 항부터 더해 큰 n에서의 언더플로를 피한다.
export function upper95(short: number, n: number) {
  if (short === n) return 1;
  if (!short) return -Math.expm1(Math.log(0.05) / n);
  let logChoose = 0;
  for (let i = 1; i <= Math.min(short, n - short); i++) logChoose += Math.log((n - i + 1) / i);
  let lo = short / n, hi = 1;
  for (let step = 0; step < 48; step++) {
    const p = (lo + hi) / 2;
    let term = Math.exp(logChoose + short * Math.log(p) + (n - short) * Math.log1p(-p));
    let cdf = term;
    for (let i = short; i > 0 && cdf <= 0.05 && term > 1e-16; i--) {
      term *= (i / (n - i + 1)) * ((1 - p) / p);
      cdf += term;
    }
    if (cdf > 0.05) lo = p;
    else hi = p;
  }
  return hi;
}

function shortage(home: Home) {
  return home.expected.reduce((gap, expected) => Math.max(gap, home.actual - expected), 0);
}

function score(homes: Home[], reserve: number) {
  const n = homes.length;
  if (!n) return null;
  let short = 0, worstShortage = 0, mae = 0, extra = 0, exact = 0, missingBoxes = 0;
  for (const home of homes) {
    const gap = shortage(home) - reserve;
    if (gap > 0) short++;
    worstShortage = Math.max(worstShortage, gap);
    // 구도가 많은 집이 더 큰 가중치를 갖지 않도록 집 안에서 먼저 평균을 낸다.
    for (const expected of home.expected) {
      const diff = expected + reserve - home.actual;
      const weight = 1 / home.expected.length;
      mae += Math.abs(diff) * weight;
      extra += Math.max(0, diff) * weight;
      missingBoxes += Math.max(0, -diff) * weight;
      if (!diff) exact += weight;
    }
  }
  return {
    n, short, shortRate: short / n, upper95: upper95(short, n), worstShortage,
    mae: mae / n, extra: extra / n, missingBoxes: missingBoxes / n, exactRate: exact / n,
  };
}

interface Group {
  category: StudyRow['category'];
  box: BoxType;
  homes: Map<string, Home>;
}

type Rule = { reserve: number } | { bufferMicro: number } | { ratioMicro: number } | { kind: 'clothing-tiers' };
const scale = 1_000_000n;
const squared = scale * scale;

// 화면 예시와 시험 통계에서 같은 계산을 쓴다. 입력 분량은 백만분의 1박스 단위다.
export function prepareBoxes(amount: number, rule: Rule) {
  if ('reserve' in rule) return Math.ceil(amount / 1e6) + rule.reserve;
  if ('ratioMicro' in rule) {
    const multiplier = scale + BigInt(rule.ratioMicro);
    return Number((BigInt(amount) * multiplier + squared - 1n) / squared);
  }
  // 별도 합성 확인 시험에서만 쓰는 보조 후보. 앱이나 실측 보정에 적용하지 않는다.
  const margin = 'bufferMicro' in rule ? rule.bufferMicro
    : amount <= 2e6 ? 650000 : amount <= 3e6 ? 950000 : 1250000;
  return Math.ceil((amount + margin) / 1e6);
}

function scoreAmounts(test: Home[], rule: Rule) {
  let meanReserve = 0;
  const adjusted = test.map(h => {
    const expected = h.amounts.map((value, i) => {
      const count = prepareBoxes(value, rule);
      meanReserve += (count - h.expected[i]) / h.amounts.length;
      return count;
    });
    return { ...h, expected };
  });
  return {
    meanReserve: meanReserve / adjusted.length, all: score(adjusted, 0),
    small: score(adjusted.filter(h => h.actual >= 1 && h.actual <= 3), 0),
    large: score(adjusted.filter(h => h.actual >= 4), 0),
  };
}

// 두 방법 모두 집 안에서 가장 적게 예측한 구도를 기준으로 보정한다.
function compareAmounts(calibration: Home[], test: Home[], target: Target) {
  const empty = { rounding: null, proportional: null };
  if (!test.length || [...calibration, ...test].some(h => h.amounts.length !== h.expected.length)) return empty;
  const minima = calibration.map(h => ({
    actual: h.actual, amount: h.amounts.reduce((a, b) => Math.min(a, b)),
  }));
  // ceil(분량 + 여유분) ≥ 기준 수량이 되려면 바로 아래 정수보다 커야 한다.
  const gaps = minima.map(({ actual, amount }) => (actual - 1) * 1e6 + 1 - amount);
  const bufferMicro = reserveFor(gaps, target);
  if (bufferMicro === null) return empty;
  const rounding = { bufferMicro, ...scoreAmounts(test, { bufferMicro }) };

  // 비례 보정은 큰 짐의 부족에 대비해 한 집을 더한 순위를 쓴다. 곱셈도 정수로 처리한다.
  const ratios = minima.map(({ actual, amount }) => {
    if (!actual) return 0;
    if (!amount) return Infinity;
    return Number(BigInt(actual - 1) * squared / BigInt(amount) + 1n - scale);
  });
  const ratioMicro = correctedReserve(ratios, target);
  if (ratioMicro === null || !Number.isSafeInteger(ratioMicro)) return { rounding, proportional: null };
  const rule = { ratioMicro };
  if (test.some(h => h.amounts.some(v => !Number.isSafeInteger(prepareBoxes(v, rule))))) {
    return { rounding, proportional: null };
  }
  return { rounding, proportional: { ratioMicro, ...scoreAmounts(test, rule) } };
}

function summarize(group: Group, target: Target, confirm: boolean) {
  const homes = [...group.homes.values()];
  const calibration = homes.filter(h => h.split === 'calibration');
  const valid = calibration.filter(h => !h.missing);
  const scores = valid.map(shortage);
  const reserve = reserveFor(scores, target);
  const test = homes.filter(h => h.split === 'test');
  const complete = test.filter(h => !h.missing);
  const compare = (subset: Home[]) => ({
    base: score(subset, 0), upper: reserve === null ? null : score(subset, reserve),
  });
  const bands = {
    all: compare(complete),
    zero: compare(complete.filter(h => !h.actual)),
    small: compare(complete.filter(h => h.actual >= 1 && h.actual <= 3)),
    large: compare(complete.filter(h => h.actual >= 4)),
  };
  const unresolvedRate = bands.all.upper
    ? (bands.all.upper.short + test.length - complete.length) / test.length : null;
  const variants = compareAmounts(valid, complete, target);
  const tiered = confirm && group.category === 'clothes' && target === 10 && variants.rounding
    ? scoreAmounts(complete, { kind: 'clothing-tiers' }) : null;
  const candidates = reserve === null || !bands.all.upper ? [] : [{
    id: 'fixed', meanReserve: reserve, shortRate: bands.all.upper.shortRate,
    largeRate: bands.large.upper?.shortRate ?? null,
  }];
  for (const [id, option] of Object.entries({ ...variants, tiered })) {
    if (option?.all) candidates.push({
      id, meanReserve: option.meanReserve, shortRate: option.all.shortRate, largeRate: option.large?.shortRate ?? null,
    });
  }
  const withLarge = candidates.filter(c => c.largeRate !== null && c.largeRate <= target / 100);
  return {
    category: group.category, box: group.box, target, reserve, bands,
    ...variants, tiered, leastObserved: lowestObserved(candidates, target),
    leastWithLarge: lowestObserved(withLarge, target),
    unresolvedRate, corrected: correctedReserve(scores, target),
    calibrationShort: reserve === null ? null : scores.filter(gap => gap > reserve).length,
    oneLessShort: reserve === null || !reserve ? null : scores.filter(gap => gap >= reserve).length,
    trainingHomes: homes.length - calibration.length - test.length,
    calibrationHomes: scores.length, calibrationMissing: calibration.length - scores.length,
    testHomes: test.length, incompleteHomes: test.length - complete.length,
    testViews: test.reduce((n, h) => n + h.expected.length + h.missing, 0),
    missingViews: test.reduce((n, h) => n + h.missing, 0),
    test: test.map(h => ({
      home: h.id, actual: h.actual, missing: h.missing,
      min: h.expected.length ? h.expected.reduce((a, b) => Math.min(a, b)) : null,
      max: h.expected.length ? h.expected.reduce((a, b) => Math.max(a, b)) : null,
      shortage: h.missing ? null : shortage(h),
    })),
  };
}

export function evaluate(rows: StudyRow[], target: Target, { confirm = false } = {}) {
  const groups = new Map<string, Group>();
  for (const row of rows) {
    const key = row.category + '/' + row.box;
    if (!groups.has(key)) groups.set(key, { category: row.category, box: row.box, homes: new Map() });
    const { homes } = groups.get(key)!;
    if (!homes.has(row.home)) homes.set(row.home, {
      id: row.home, split: row.split, actual: row.actual, expected: [], amounts: [], missing: 0,
    });
    const home = homes.get(row.home)!;
    if (row.expected === null) home.missing++;
    else home.expected.push(row.expected);
    if (row.amountMicro !== null) home.amounts.push(row.amountMicro);
  }
  return Array.from(groups.values(), group => summarize(group, target, confirm && rows[0].source === 'synthetic'));
}
