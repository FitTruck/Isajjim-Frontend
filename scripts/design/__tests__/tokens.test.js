const fs = require('fs');
const path = require('path');
const { buildTokens } = require('../tokens');

const root = path.resolve(__dirname, '../../..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

const studio = (global, extra = {}) => ({
  global,
  ...extra,
  $themes: [],
  $metadata: { tokenSetOrder: ['global', ...Object.keys(extra)] },
});

describe('디자인 토큰 변환', () => {
  it('그룹마다 상수를 만들고 px 값은 숫자로 바꾼다', () => {
    const code = buildTokens(
      studio({
        color: { brand: { value: '#FF480E', type: 'color' } },
        spacing: { md: { value: '16px', type: 'spacing' }, sm: { value: 8, type: 'spacing' } },
      }),
    );
    expect(code).toBe(
      [
        'export const color = {',
        "  brand: '#FF480E',",
        '} as const;',
        '',
        'export const spacing = {',
        '  md: 16,',
        '  sm: 8,',
        '} as const;',
        '',
      ].join('\n'),
    );
  });

  it('다른 토큰을 가리키는 값은 그 값으로 바꾼다', () => {
    const code = buildTokens(
      studio({
        color: {
          orange: { value: '#FF480E', type: 'color' },
          brand: { value: '{color.orange}', type: 'color' },
        },
      }),
    );
    expect(code).toContain("brand: '#FF480E',");
  });

  it('뒤에 오는 세트가 앞의 값을 덮어쓴다', () => {
    const code = buildTokens(
      studio(
        { color: { brand: { value: '#FF480E', type: 'color' } } },
        { test: { color: { brand: { value: '#0064FF', type: 'color' } } } },
      ),
    );
    expect(code).toContain("brand: '#0064FF',");
  });

  it('W3C 형식의 $value와 $type도 읽고 묶음은 중첩 객체로 만든다', () => {
    const code = buildTokens(
      studio({
        color: { gray: { 100: { $value: '#F6F6F6', $type: 'color' } } },
      }),
    );
    expect(code).toContain("  gray: {\n    '100': '#F6F6F6',\n  },");
  });

  it('없는 토큰을 가리키거나 서로 가리키면 멈춘다', () => {
    expect(() => buildTokens(studio({ color: { brand: { value: '{color.none}', type: 'color' } } }))).toThrow(
      'color.brand: color.none 토큰이 없습니다',
    );
    expect(() =>
      buildTokens(
        studio({
          color: { a: { value: '{color.b}', type: 'color' }, b: { value: '{color.a}', type: 'color' } },
        }),
      ),
    ).toThrow('서로 가리킵니다');
  });

  it('코드로 바꿀 수 없는 값과 종류는 멈춘다', () => {
    expect(() =>
      buildTokens(
        studio({ spacing: { md: { value: '{spacing.sm} * 2', type: 'spacing' }, sm: { value: 8, type: 'spacing' } } }),
      ),
    ).toThrow('spacing.md: 숫자로 바꿀 수 없는 값');
    expect(() => buildTokens(studio({ shadow: { card: { value: { x: 0 }, type: 'boxShadow' } } }))).toThrow(
      'shadow.card: boxShadow 종류는 지원하지 않습니다',
    );
  });

  it('따옴표와 줄바꿈이 든 값도 안전한 문자열로 만든다', () => {
    const code = buildTokens(studio({ font: { body: { value: "Pretendard', x: '1\n", type: 'fontFamilies' } } }));
    expect(code).toContain("body: 'Pretendard\\', x: \\'1\\n',");
  });

  it('저장소의 토큰 코드는 design/tokens.json에서 만든 결과와 같다', () => {
    expect(read('src/theme/tokens.ts')).toBe(buildTokens(JSON.parse(read('design/tokens.json'))));
  });
});
