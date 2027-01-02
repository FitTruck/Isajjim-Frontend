import { strictEqual } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';

const require = createRequire(import.meta.url);
const temp = mkdtempSync(join(tmpdir(), 'packing-'));
const rounds = 7;

function compile(root, name, ...files) {
  const output = join(temp, name);
  const current = 'src/domain/inventory/inventory';
  const entry = name === 'baseline' && !existsSync(join(root, current + '.ts'))
    ? 'src/components/ResultPage/inventory'
    : current;
  execFileSync(
    process.execPath,
    [
      require.resolve('typescript/bin/tsc'),
      '--noCheck',
      '--target',
      'ES2022',
      '--module',
      'commonjs',
      '--rootDir',
      '.',
      '--outDir',
      output,
      entry + '.ts',
      ...files,
    ],
    { cwd: root, stdio: 'inherit' },
  );
  return require(join(output, entry + '.js')).truckEstimate;
}

function quantile(values, fraction) {
  return [...values].sort((a, b) => a - b)[Math.ceil(values.length * fraction) - 1];
}

function measure(cases, estimators, verify, repetitions = 1) {
  const rows = estimators.map(([version, estimate]) => ({
    version,
    estimate,
    costs: cases.map(sample => verify(sample, estimate(sample.entries, sample.boxType))),
    meanMs: [],
    p95Ms: [],
  }));
  for (let round = 0; round < rounds; round++) {
    for (const row of round % 2 ? [...rows].reverse() : rows) {
      const times = [];
      for (let repeat = 0; repeat < repetitions; repeat++) {
        for (const [i, { entries, boxType }] of cases.entries()) {
          const start = performance.now();
          const plan = row.estimate(entries, boxType);
          const elapsed = performance.now() - start;
          strictEqual(plan.ready && plan.comparisonCost, row.costs[i]);
          times.push(elapsed);
        }
      }
      row.meanMs.push(times.reduce((a, b) => a + b) / times.length);
      row.p95Ms.push(quantile(times, 0.95));
    }
  }
  return rows.map(({ version, costs, meanMs, p95Ms }) => ({
    version,
    cases: cases.length,
    repetitions,
    matches: cases[0].optimum == null ? null : costs.filter((cost, i) => cost <= cases[i].optimum).length,
    misses: costs.flatMap((cost, i) => {
      const { optimum } = cases[i];
      return optimum != null && cost > optimum ? [{ index: i, optimum, cost }] : [];
    }),
    cheaper: costs.filter((cost, i) => cost < rows[0].costs[i]).length,
    dearer: costs.filter((cost, i) => cost > rows[0].costs[i]).length,
    meanMs: quantile(meanMs, 0.5),
    rangeMs: [Math.min(...meanMs), Math.max(...meanMs)],
    p95Ms: quantile(p95Ms, 0.5),
  }));
}

/** 집 크기별로 추천한 차량을 센다. */
function recommend(cases, estimators, verify) {
  return estimators.map(([version, estimate]) => {
    const fleets = cases.map(sample => {
      const plan = estimate(sample.entries);
      verify(sample, plan);
      return plan.trucks.map(({ type, quantity }) => `${type}x${quantity}`).join('+');
    });
    return {
      version,
      fleets: Object.fromEntries([...new Set(fleets)].map(f => [f, fleets.filter(x => x === f).length])),
    };
  });
}

try {
  const current = compile('.', 'current', 'scripts/packing-benchmark/poses.ts', 'scripts/packing-benchmark/verify.ts');
  const { homeSamples, samples, supportSamples, validationSamples, expandedSamples } = require(
    join(temp, 'current/scripts/packing-benchmark/samples.js'),
  );
  const { poseSamples } = require(join(temp, 'current/scripts/packing-benchmark/poses.js'));
  const { verify } = require(join(temp, 'current/scripts/packing-benchmark/verify.js'));
  const estimators = [['current', current]];
  if (process.argv[2]) estimators.unshift(['baseline', compile(process.argv[2], 'baseline')]);
  const inputs = samples();
  const measureSets = sets =>
    Object.fromEntries(Object.entries(sets).map(([name, cases]) => [name, measure(cases, estimators, verify)]));
  const groups = measureSets(inputs);
  const holdoutSeed = 20261231;
  const previous = validationSamples(holdoutSeed);
  const holdout = measureSets(previous);
  const regressions = {
    furniture30: measure([inputs.randomFurniture[30]], estimators, verify, 50),
    kitchen16: measure([inputs.randomKitchen[16]], estimators, verify, 500),
    kitchen67: measure([inputs.randomKitchen[67]], estimators, verify, 500),
    kitchen9: measure([previous.randomKitchen[9]], estimators, verify, 500),
    kitchen22: measure([previous.randomKitchen[22]], estimators, verify, 500),
  };
  const expandedSeed = 20270101;
  const expanded = measureSets(expandedSamples(expandedSeed));
  const validationSeed = 20270103;
  const validation = measureSets(expandedSamples(validationSeed));
  const poses = measureSets({ ...poseSamples(), ...supportSamples() });
  const homesSeed = 1;
  const homes = Object.fromEntries(
    Object.entries(homeSamples(homesSeed, 10)).map(([name, cases]) => [name, recommend(cases, estimators, verify)]),
  );
  const report = {
    node: process.version,
    rounds,
    groups,
    holdoutSeed,
    holdout,
    regressions,
    expandedSeed,
    expanded,
    validationSeed,
    validation,
    poses,
    homesSeed,
    homes,
  };
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
} finally {
  rmSync(temp, { recursive: true });
}
