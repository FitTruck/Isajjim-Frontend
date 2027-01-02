// 작업 폴더가 달라도 같은 파일을 검사한다. 플랫폼별 구현도 각각 검사한다.
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const root = path.resolve(__dirname, '../../src');
const allowed = {
  app: ['features', 'widgets', 'domain', 'shared'],
  features: ['widgets', 'domain', 'shared'],
  widgets: ['domain', 'shared'],
  domain: [],
  shared: [],
  testing: ['app', 'features', 'widgets', 'domain', 'shared'],
};
const files = new Set(
  fs
    .readdirSync(root, { recursive: true })
    .map(file => file.split(path.sep).join('/'))
    .filter(file => /\.tsx?$/.test(file) && !file.includes('__tests__/')),
);
const platforms = ['ios', 'android', 'web'];
const graphs = platforms.map(() => new Map());
const errors = new Set();

function connect(file, specifier, typeOnly) {
  const layer = file.split('/')[0];
  if (!specifier.startsWith('.')) {
    // 도메인의 유일한 외부 의존성은 공휴일 계산용 음력 변환이다.
    if (layer === 'domain' && specifier !== 'korean-lunar-calendar') {
      errors.add(`${file} → ${specifier} (도메인 외부 의존성)`);
    }
    return;
  }
  const target = path.posix.join(path.posix.dirname(file), specifier);
  if ((target.startsWith('../assets/') || target === '../app.json') && layer !== 'domain') {
    if (!fs.existsSync(path.resolve(root, target))) errors.add(`${file} → ${target} (에셋 없음)`);
    return;
  }
  const next = target.split('/')[0];
  if (target.includes('__tests__/') || (layer !== next && !allowed[layer]?.includes(next))) {
    errors.add(`${file} → ${target} (계층 위반)`);
  }
  platforms.forEach((platform, index) => {
    const variants = platform === 'web' ? ['.web', ''] : ['.' + platform, '.native', ''];
    const suffixes = variants.flatMap(variant => [variant + '.ts', variant + '.tsx']);
    const resolved = ['', ...suffixes, ...suffixes.map(s => '/index' + s)]
      .map(suffix => target + suffix)
      .find(candidate => files.has(candidate));
    if (!resolved) errors.add(`${file} → ${target} (경로 없음)`);
    else if (!typeOnly) graphs[index].get(file).add(resolved);
  });
}

for (const file of files) {
  if (!Object.hasOwn(allowed, file.split('/')[0])) errors.add(`${file} (알 수 없는 계층)`);
  graphs.forEach(graph => graph.set(file, new Set()));
  const source = ts.createSourceFile(file, fs.readFileSync(path.join(root, file), 'utf8'), ts.ScriptTarget.Latest);
  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (node.moduleSpecifier)
        connect(file, node.moduleSpecifier.text, node.isTypeOnly || node.importClause?.isTypeOnly);
    } else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword || node.expression.text === 'require') &&
      node.arguments[0] &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      connect(file, node.arguments[0].text, false);
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      connect(file, node.argument.literal.text, true);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}

for (const graph of graphs) {
  const done = new Set();
  function visitDependencies(file, stack) {
    if (done.has(file)) return;
    if (stack.includes(file)) {
      errors.add('순환 참조 ' + [...stack.slice(stack.indexOf(file)), file].join(' → '));
      return;
    }
    for (const target of graph.get(file)) visitDependencies(target, [...stack, file]);
    done.add(file);
  }
  for (const file of files) visitDependencies(file, []);
}
if (errors.size) {
  console.error([...errors].join('\n'));
  process.exitCode = 1;
} else {
  process.stdout.write(`계층 및 순환 참조 검사 통과 (${files.size}개 파일)\n`);
}
