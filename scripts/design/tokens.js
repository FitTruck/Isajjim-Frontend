const NUMBER_TYPES = new Set(['spacing', 'sizing', 'dimension', 'borderRadius', 'borderWidth', 'fontSizes']);
const STRING_TYPES = new Set(['color', 'fontFamilies', 'fontWeights']);
const REFERENCE = /\{([^{}]+)\}/g;
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isToken = node => isObject(node) && ('value' in node || '$value' in node);

function mergeSets(json) {
  const names = json.$metadata?.tokenSetOrder ?? Object.keys(json).filter(key => !key.startsWith('$'));
  const merge = (target, source) => {
    for (const [key, value] of Object.entries(source)) {
      if (key.startsWith('$')) continue;
      target[key] =
        isObject(value) && !isToken(value) && isObject(target[key]) && !isToken(target[key])
          ? merge(target[key], value)
          : value;
    }
    return target;
  };
  return names.reduce((tokens, name) => merge(tokens, json[name] ?? {}), {});
}

function flatten(node, path = [], found = new Map()) {
  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith('$') || !isObject(value)) continue;
    const next = [...path, key];
    if (isToken(value))
      found.set(next.join('.'), { value: value.$value ?? value.value, type: value.$type ?? value.type });
    else flatten(value, next, found);
  }
  return found;
}

function resolver(tokens) {
  const done = new Map();
  const resolve = (name, seen = []) => {
    if (done.has(name)) return done.get(name);
    if (seen.includes(name)) throw new Error(`${seen[0]}: ${[...seen, name].join(' → ')} 토큰이 서로 가리킵니다`);
    const token = tokens.get(name);
    if (typeof token.value !== 'string') return token.value;
    const whole = token.value.match(/^\{([^{}]+)\}$/);
    const lookup = ref => {
      if (!tokens.has(ref)) throw new Error(`${seen[0] ?? name}: ${ref} 토큰이 없습니다`);
      return resolve(ref, [...seen, name]);
    };
    const value = whole ? lookup(whole[1]) : token.value.replace(REFERENCE, (_, ref) => String(lookup(ref)));
    done.set(name, value);
    return value;
  };
  return resolve;
}

function convert(name, type, value) {
  if (NUMBER_TYPES.has(type)) {
    const number = typeof value === 'number' ? value : String(value).match(/^(-?\d+(?:\.\d+)?)(?:px)?$/)?.[1];
    if (number === undefined) throw new Error(`${name}: 숫자로 바꿀 수 없는 값 ${JSON.stringify(value)}`);
    return Number(number);
  }
  if (STRING_TYPES.has(type)) return String(value);
  throw new Error(`${name}: ${type} 종류는 지원하지 않습니다`);
}

const quote = text => `'${JSON.stringify(text).slice(1, -1).replace(/\\"/g, '"').replace(/'/g, "\\'")}'`;
const key = name => (IDENTIFIER.test(name) ? name : quote(name));

function print(node, depth) {
  const pad = '  '.repeat(depth);
  return Object.entries(node)
    .map(([name, value]) =>
      isObject(value)
        ? `${pad}${key(name)}: {\n${print(value, depth + 1)}${pad}},\n`
        : `${pad}${key(name)}: ${typeof value === 'number' ? value : quote(value)},\n`,
    )
    .join('');
}

function buildTokens(json) {
  const tokens = flatten(mergeSets(json));
  const resolve = resolver(tokens);
  const groups = {};
  for (const [name, token] of tokens) {
    const [group, ...rest] = name.split('.');
    if (!rest.length) throw new Error(`${name}: 토큰은 그룹 안에 있어야 합니다`);
    if (!IDENTIFIER.test(group)) throw new Error(`${name}: 그룹 이름은 영문과 숫자로 써야 합니다`);
    let target = (groups[group] ??= {});
    for (const part of rest.slice(0, -1)) target = target[part] ??= {};
    target[rest.at(-1)] = convert(name, token.type, resolve(name));
  }
  return Object.entries(groups)
    .map(([group, node]) => `export const ${group} = {\n${print(node, 1)}} as const;\n`)
    .join('\n');
}

module.exports = { buildTokens };
