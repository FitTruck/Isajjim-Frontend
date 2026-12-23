import { describe, expect, it } from '@jest/globals';
import {
  CSV_HEADER, evaluate, parseStudy, reserveFor, upper95, correctedReserve, prepareBoxes, checkCohorts, lowestObserved,
} from '../evaluation';

const line = (id: string, actual: number, expected: string | number, split = 'test', view = 'view') =>
  `measured,${split},${id},set-${id},${view},clothes,DAN_PLASTIC_BOX_5,${actual},${expected}`;
const rows = (...lines: string[]) => [CSV_HEADER, ...lines].join('\r\n');
const calibration = Array.from({ length: 19 }, (_, i) => line('c' + i, 4, i === 3 ? 2 : 4, 'calibration'));

describe('상한 보정 데이터', () => {
  it('같은 집의 여러 구도와 두 규격을 보존하고 식별자 앞뒤 공백과 BOM을 정리한다', () => {
    const a = line('a', 3, 2).replace('set-a', '"set-x|set-a"');
    const data = parseStudy('\uFEFF' + rows(a, a.replace('view', 'second'), a.replace('DAN_PLASTIC_BOX_5', 'BOX_5')));
    expect(data).toHaveLength(3);
    expect(data[0].sets).toEqual(['set-a', 'set-x']);
    expect(data[2].box).toBe('BOX_5');
  });

  it('집이나 실물 세트가 학습·보정·시험에 걸쳐 중복되면 거부한다', () => {
    const a = line('a', 2, 1);
    for (const split of ['calibration', 'train']) {
      expect(() => parseStudy(rows(a, line('A', 2, 1, split).replace('set-A', 'other')))).toThrow(/집/);
      expect(() => parseStudy(rows(a, line('b', 2, 1, split).replace('set-b', 's1|set-a')))).toThrow(/세트/);
    }
    expect(() => parseStudy(rows(a, a.replace('test', 'train').replace('DAN_PLASTIC_BOX_5', 'BOX_5')))).toThrow(/집/);
  });

  it('다른 구도로 실제 수량 또는 세트가 바뀌거나 독립된 집으로 복제되면 거부한다', () => {
    const a = line('a', 2, 1);
    expect(() => parseStudy(rows(a, a))).toThrow(/구도/);
    expect(() => parseStudy(rows(a, line('a', 3, 2, 'test', 'side')))).toThrow(/실제/);
    expect(() => parseStudy(rows(a, line('a', 2, 1, 'test', 'side').replace('set-a', 's2')))).toThrow(/세트/);
    expect(() => parseStudy(rows(a, line('b', 2, 1).replace('set-b', 'set-a')))).toThrow(/세트/);
    expect(() => parseStudy(rows(a, line('b', 1, 2).replace('measured', 'synthetic')))).toThrow(/혼합/);
  });

  it('빈 예측은 미측정이고 0은 실제 예측으로 기록한다', () => {
    const data = parseStudy(rows(line('a', 2, ''), line('b', 2, 0)));
    expect(data.map(row => row.expected)).toEqual([null, 0]);
  });

  it('별도 시험을 비교할 때 보정 기록이 바뀌었거나 시험 집·세트가 겹치면 거부한다', () => {
    const record = (row: string) => parseStudy(rows(line('cal', 4, 3, 'calibration'), row)
      .replaceAll('measured', 'synthetic'));
    const a = record(line('a', 4, 4));
    const b = record(line('b', 4, 1));
    expect(() => checkCohorts([a, b])).not.toThrow();
    expect(() => checkCohorts([a, [b[1], b[0]]])).not.toThrow();
    expect(() => checkCohorts([a, a])).toThrow(/시험 집/);
    expect(() => checkCohorts([a, record(line('b', 2, 2).replace('set-b', 'set-a'))])).toThrow(/세트/);
    expect(() => checkCohorts([a, [{ ...b[0], expected: 1 }, b[1]]])).toThrow(/보정/);
    expect(() => checkCohorts([a, [...b, { ...a[1], split: 'train' }]])).toThrow(/학습/);
  });

  it('틀린 열·구분·실측 수량·규격·식별자를 줄 번호와 함께 거부한다', () => {
    const valid = line('a', 2, 1);
    expect(() => parseStudy('x,y\n1,2')).toThrow(/첫 줄/);
    expect(() => parseStudy(CSV_HEADER)).toThrow(/비어/);
    for (const bad of [
      valid + ',extra', valid.replace('test', 'other'), valid.replace('clothes', 'food'),
      valid.replace('DAN_PLASTIC_BOX_5', 'X'), valid.replace('measured', 'unknown'),
      valid.replace('set-a', '=s1'), valid.replace('set-a', 's|s'), valid.replace('set-a', '"s'),
      valid.replace(',2,1', ',,0'), line('a', 1, '-1'), line('a', 1, '0.3'), line('a', 2, '1e5'),
    ]) expect(() => parseStudy(rows(bad))).toThrow(/2행/);
  });
});

describe('집 단위 준비 수량', () => {
  it('보정 집의 10%까지 부족을 허용하는 최소 정수로 선택하고 작은 표본은 보류한다', () => {
    expect(reserveFor(Array(9).fill(1), 10)).toBeNull();
    expect(reserveFor(Array(10).fill(1), 10)).toBe(1);
    const scores = [...Array(11).fill(0), ...Array(13).fill(1), 2, 2];
    expect(reserveFor(scores, 10)).toBe(1);
    expect(correctedReserve(scores, 10)).toBe(2);
    expect(reserveFor(scores, 5)).toBe(2);
    expect(reserveFor(scores, 1)).toBeNull();
    expect(correctedReserve(scores, 1)).toBeNull();
    expect(reserveFor(Array(19).fill(-1), 10)).toBe(0);
    expect(reserveFor([...Array(99).fill(0), 3], 1)).toBe(0);
    expect(reserveFor([...Array(9).fill(0), 2], 10)).toBe(0);
    expect(reserveFor([...Array(8).fill(0), 3, 2], 10)).toBe(2);
  });

  it('관측 부족률이 목표 이하인 방식 중에서만 여분을 비교하고 동률이면 기존 방식을 유지한다', () => {
    const options = [
      { id: 'fixed', meanReserve: 1, shortRate: 0.06 },
      { id: 'space', meanReserve: 0.6, shortRate: 0.100001 },
      { id: 'scaled', meanReserve: 0.8, shortRate: 0.1 },
    ];
    expect(lowestObserved(options, 10)?.id).toBe('scaled');
    expect(lowestObserved(options, 5)).toBeNull();
    expect(lowestObserved([], 10)).toBeNull();
    expect(lowestObserved([{ ...options[0], meanReserve: 0.8 }, ...options], 10)?.id).toBe('fixed');
  });

  it('매 집의 가장 큰 부족분으로 보정하고 시험·학습 정답이 바뀌어도 여분을 유지한다', () => {
    const repeated = [...calibration, line('c8', 4, 1, 'calibration', 'side'), line('c19', 4, 1, 'calibration')];
    const study = (actual: number) => evaluate(parseStudy(rows(...repeated, line('t1', actual, 3),
      line('tr', 500, 0, 'train'))), 5)[0];
    expect(study(4).reserve).toBe(3);
    expect(study(18).reserve).toBe(3);
    expect(study(4).calibrationHomes).toBe(20);
    expect(study(4).bands.all.upper?.short).toBe(0);
    expect(study(18).bands.all.upper?.short).toBe(1);
  });

  it('같은 집의 구도 수가 늘어도 평균 오차와 부족률은 집별로 계산한다', () => {
    const result = evaluate(parseStudy(rows(...calibration, line('c19', 4, 2, 'calibration'),
      line('t1', 2, 1), line('t1', 2, 3, 'test', 'side'), line('t2', 5, 2),
      line('t3', 1, ''), line('t4', 0, 0), line('t3', 1, 1, 'test', 'side'))), 5)[0];
    expect(result.testHomes).toBe(4);
    expect(result.testViews).toBe(6);
    expect(result.incompleteHomes).toBe(1);
    expect(result.bands.all.base).toMatchObject({ n: 3, short: 2, worstShortage: 3 });
    expect(result.bands.all.base?.mae).toBeCloseTo(4 / 3);
    expect(result.bands.all.upper).toMatchObject({ n: 3, short: 1, worstShortage: 1 });
    expect(result.bands.small.base?.n).toBe(1);
    expect(result.bands.large.base?.n).toBe(1);
    expect(result.bands.zero.base?.n).toBe(1);
    expect(result.bands.small.upper?.short).toBe(0);
    expect(result.bands.large.upper?.short).toBe(1);
    expect(result.unresolvedRate).toBe(0.5);
  });

  it('품목·규격별로 보정하고, 실측이 빠진 집이나 표본이 부족한 조합에는 상한을 부여하지 않는다', () => {
    const data = parseStudy(rows(...calibration, line('d', 3, 2), line('b', 3, 1).replace('clothes', 'books'),
      line('d', 4, 2).replace('DAN_PLASTIC_BOX_5', 'BOX_5'), line('c3', 4, '', 'calibration', 'side')));
    const result = evaluate(data, 5);
    expect(result).toHaveLength(3);
    expect(result.map(r => r.reserve)).toEqual([null, null, null]);
    expect(result[0].calibrationHomes).toBe(18);
    expect(result[0].bands.all.upper).toBeNull();
    expect(result[0].bands.all.base?.n).toBe(1);
  });

  it('작은 표본에서 0건이어도 실제 부족률이 0%라고 해석하지 않는다', () => {
    expect(upper95(0, 30)).toBeCloseTo(0.09503385, 7);
    expect(upper95(1, 30)).toBeCloseTo(0.148596, 5);
    expect(upper95(0, 59)).toBeLessThan(0.05);
    expect(upper95(0, 58)).toBeGreaterThan(0.05);
    expect(upper95(4, 4)).toEqual(1);
  });

  it('올림 직전 분량에서 추가 박스가 꼭 필요한 경계를 백만분의 1 단위로 구한다', () => {
    const cases = Array.from({ length: 10 }, (_, i) => line('c' + i, 3, 2, 'calibration') + ',1.6');
    const data = [CSV_HEADER + ',expected_amount', ...cases,
      line('a', 3, 2) + ',1.6', line('b', 2, 2) + ',1.599999', line('c', 1, '') + ','].join('\n');
    const result = evaluate(parseStudy(data), 10)[0];
    expect(result.reserve).toBe(1);
    expect(result.rounding).toMatchObject({ bufferMicro: 400001, meanReserve: 0.5 });
    expect(result.rounding?.all).toMatchObject({ n: 2, short: 0, mae: 0 });
    expect(result.rounding?.large).toBeNull();
    expect(evaluate(parseStudy(data), 1)[0].rounding).toBeNull();
  });

  it('예상 사용량과 모순되거나 빠진 소수 분량은 비교하지 않는다', () => {
    for (const bad of ['1.0000001', '2.5', '', '-1', '1']) {
      expect(() => parseStudy(CSV_HEADER + ',expected_amount\n' + line('a', 3, 2) + ',' + bad)).toThrow(/2행/);
    }
    expect(evaluate(parseStudy(rows(...calibration, line('a', 2, 1))), 10)[0].rounding).toBeNull();
  });

  it('분량에 비례한 여분은 보정 집의 가장 낮은 예측을 쓰고 올림 경계를 넘긴다', () => {
    const data = [CSV_HEADER + ',expected_amount',
      ...Array.from({ length: 10 }, (_, i) => line('c' + i, 4, 3, 'calibration') + ',3'),
      line('c0', 4, 2, 'calibration', 'side') + ',2',
      line('a', 1, 1) + ',0.5', line('b', 4, 2) + ',2', line('b', 4, 3, 'test', 'side') + ',2.1',
      line('c', 1, 0) + ',0', line('d', 4, '') + ','].join('\n');
    const result = evaluate(parseStudy(data), 10)[0];
    expect(result.proportional?.ratioMicro).toBe(500001);
    expect(result.proportional?.meanReserve).toBeCloseTo(0.5);
    expect(result.proportional?.all).toMatchObject({ n: 3, short: 1, worstShortage: 1 });
    expect(result.proportional?.large).toMatchObject({ n: 1, short: 0 });
    expect(evaluate(parseStudy(data), 5)[0].proportional).toBeNull();
    expect(evaluate(parseStudy(data.replace(',4,2,2\n', ',4,0,0\n')), 10)[0].proportional).toBeNull();
  });

  it('분량이 없거나 비례식 결과가 정확한 정수 범위를 넘으면 비례 보정을 보류한다', () => {
    const cases = Array.from({ length: 10 }, (_, i) => line('c' + i, 999999999, 1, 'calibration') + ',0.000001');
    const data = [CSV_HEADER + ',expected_amount', ...cases, line('a', 3, 1) + ',1'].join('\n');
    expect(evaluate(parseStudy(data), 10)[0].proportional).toBeNull();
    const extreme = data.replaceAll(',999999999,1,', ',7000,1,').replace(',3,1,1', ',3,999999999,999999999');
    expect(evaluate(parseStudy(extreme), 10)[0].proportional).toBeNull();
    expect(evaluate(parseStudy(rows(...calibration, line('a', 2, 1))), 10)[0].proportional).toBeNull();
  });

  it('비어 있는 집의 0박스 예측에는 비례 여분을 추가하지 않는다', () => {
    const cases = Array.from({ length: 10 }, (_, i) => line('c' + i, 0, 0, 'calibration') + ',0');
    const data = [CSV_HEADER + ',expected_amount', ...cases, line('a', 0, 0) + ',0', '  '].join('\n');
    const result = evaluate(parseStudy(data), 10)[0];
    expect(result.proportional).toMatchObject({ ratioMicro: 0, meanReserve: 0, all: { short: 0 } });
    expect(result.leastObserved?.id).toBe('fixed');
    expect(result.leastWithLarge).toBeNull();
  });

  it('전체는 목표를 지키지만 4개 이상에서 부족한 방식은 별도 비교에서 제외한다', () => {
    const records = [CSV_HEADER + ',expected_amount',
      ...Array.from({ length: 10 }, (_, i) => line('c' + i, 2, 1, 'calibration') + ',0.9'),
      ...Array.from({ length: 9 }, (_, i) => line('t' + i, 1, 1) + ',0.2'),
      line('big', 4, 3) + ',2.1'];
    const result = evaluate(parseStudy(records.join('\n')), 10)[0];
    expect(result.leastObserved).toMatchObject({ id: 'rounding', shortRate: 0.1 });
    expect(result.leastWithLarge).toMatchObject({ id: 'fixed', shortRate: 0, largeRate: 0 });
    expect(result.rounding?.large?.shortRate).toBe(1);
  });

  it('개별 분량 비교와 집 단위 평가에 같은 정수 올림을 사용한다', () => {
    expect(prepareBoxes(1_200_000, { reserve: 1 })).toBe(3);
    expect(prepareBoxes(1_200_000, { bufferMicro: 800000 })).toBe(2);
    expect(prepareBoxes(1_200_000, { bufferMicro: 800001 })).toBe(3);
    expect(prepareBoxes(2_000_000, { ratioMicro: 500000 })).toBe(3);
    expect(prepareBoxes(2_000_001, { ratioMicro: 500000 })).toBe(4);
    const rule = { kind: 'clothing-tiers' } as const;
    const amounts = [350000, 350001, 2000000, 2000001, 2050000, 2050001, 3000000, 3000001, 3750000, 3750001];
    expect(amounts.map(v => prepareBoxes(v, rule))).toEqual([1, 2, 3, 3, 3, 4, 4, 5, 5, 6]);
  });

  it('구간별 규칙은 별도로 지정한 합성 의류 최종 시험의 10% 목표에서만 비교한다', () => {
    const cases = Array.from({ length: 24 }, (_, i) => line('c' + i, 3, 2, 'calibration') + ',1.6');
    const measured = [CSV_HEADER + ',expected_amount', ...cases, line('t1', 2, 2) + ',1.2',
      line('t2', 6, 4) + ',3.9', line('t3', 4, '') + ','].join('\n');
    const trial = measured.replaceAll('measured', 'synthetic');
    const confirm = { confirm: true };
    expect(evaluate(parseStudy(measured), 10, confirm)[0].tiered).toBeNull();
    expect(evaluate(parseStudy(trial), 10)[0].tiered).toBeNull();
    expect(evaluate(parseStudy(trial), 5, confirm)[0].tiered).toBeNull();
    expect(evaluate(parseStudy(trial.replaceAll('clothes', 'books')), 10, confirm)[0].tiered).toBeNull();
    const tiered = evaluate(parseStudy(trial), 10, confirm)[0].tiered;
    expect(tiered?.meanReserve).toBe(1);
    expect(tiered?.all).toMatchObject({ n: 2, short: 0, worstShortage: 0 });
    expect(tiered?.large?.n).toBe(1);
  });
});
