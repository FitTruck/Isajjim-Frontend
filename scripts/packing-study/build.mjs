// Assemble a local, self-contained browser tool. No server or runtime packages.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const here = fileURLToPath(new URL('.', import.meta.url));
const read = file => readFileSync(join(here, file), 'utf8');
const output = resolve(process.argv[2] ?? 'dist/packing-study');
const compile = file => ts.transpileModule(read(file), {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ES2020 },
}).outputText;
const compiled = compile('evaluation.ts');
const { CSV_HEADER, parseStudy, checkCohorts, evaluate } = await import(
  'data:text/javascript;base64,' + Buffer.from(compiled).toString('base64')
);
const experiments = {};
const studies = [];
for (const [cohort, path] of [['experiment', process.argv[3]], ['forward', process.argv[4]], ['confirm', process.argv[5]]]) {
  if (!path) continue;
  const text = readFileSync(path, 'utf8');
  const rows = parseStudy(text);
  if (rows.some(row => row.source !== 'synthetic')) {
    throw new Error('배포 파일에는 합성 기록만 포함할 수 있습니다. 실측 파일은 검증 화면에서 열어 주세요.');
  }
  experiments[cohort] = text;
  studies.push({ cohort, rows });
}
checkCohorts(studies.map(s => s.rows));
const example = read('example.csv');
parseStudy(example);
const script = [
  compiled,
  // These two app modules have only type imports. Keep the demo and the app on the same packing rules.
  compile('../../src/packing/boxSpecs.ts'),
  compile('../../src/packing/packSmallItems.ts'),
  'const experiments = ' + JSON.stringify(experiments).replaceAll('<', '\\u003c') + ';',
  'const exampleData = ' + JSON.stringify(example).replaceAll('<', '\\u003c') + ';',
  read('viewer.js'),
].join('\n');

mkdirSync(output, { recursive: true });
const page = read('template.html')
  .replace('/* STYLE */', () => read('study.css'))
  .replace('/* APP */', () => script);
writeFileSync(join(output, 'index.html'), page);
writeFileSync(join(output, 'template.csv'), '\uFEFF' + CSV_HEADER + '\r\n');
writeFileSync(join(output, 'example.csv'), '\uFEFF' + example);
for (const { cohort, rows } of studies) {
  const result = JSON.stringify({
    source: 'synthetic', cohort, target: 10, groups: evaluate(rows, 10, { confirm: cohort === 'confirm' }),
  }, null, 2);
  const file = cohort === 'experiment' ? 'first' : cohort;
  writeFileSync(join(output, file + '-summary.json'), result);
  if (cohort === studies.at(-1).cohort) writeFileSync(join(output, 'summary.json'), result);
}
console.log(join(output, 'index.html'));
