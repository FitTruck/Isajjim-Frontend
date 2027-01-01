const { exportAssets } = require('../figmaAssets');

const reply = (body, ok = true, status = 200) => ({
  ok,
  status,
  json: async () => body,
  arrayBuffer: async () => new TextEncoder().encode(body).buffer,
});

describe('피그마 에셋 내려받기', () => {
  it('형식과 배율이 같은 노드를 한 번에 요청하고 파일 내용을 돌려준다', async () => {
    const fetch = jest.fn(async url => {
      if (url.includes('/v1/images/FILE')) {
        return reply({
          err: null,
          images: { '1:2': 'https://cdn/bell', '3:4': 'https://cdn/back', '5:6': 'https://cdn/logo' },
        });
      }
      return reply(`bytes of ${url}`);
    });
    const files = await exportAssets(
      {
        file: 'FILE',
        nodes: {
          'assets/figma/bell.svg': '1:2',
          'assets/figma/back.svg': '3:4',
          'assets/figma/logo.png': { node: '5:6', scale: 2 },
        },
      },
      { token: 'secret', fetch },
    );

    expect(fetch.mock.calls.filter(([url]) => url.includes('/v1/images/')).map(([url]) => url)).toEqual([
      'https://api.figma.com/v1/images/FILE?ids=1%3A2%2C3%3A4&format=svg&scale=1',
      'https://api.figma.com/v1/images/FILE?ids=5%3A6&format=png&scale=2',
    ]);
    expect(fetch.mock.calls[0][1]).toEqual({ headers: { 'X-Figma-Token': 'secret' } });
    expect(files.map(({ path, bytes }) => [path, bytes.toString()])).toEqual([
      ['assets/figma/bell.svg', 'bytes of https://cdn/bell'],
      ['assets/figma/back.svg', 'bytes of https://cdn/back'],
      ['assets/figma/logo.png', 'bytes of https://cdn/logo'],
    ]);
  });

  it('피그마가 그리지 못한 노드나 실패한 요청은 멈춘다', async () => {
    const missing = jest.fn(async () => reply({ err: null, images: { '1:2': null } }));
    await expect(
      exportAssets({ file: 'FILE', nodes: { 'assets/figma/bell.svg': '1:2' } }, { token: 't', fetch: missing }),
    ).rejects.toThrow('assets/figma/bell.svg: 피그마에서 1:2 노드를 그리지 못했습니다');

    const denied = jest.fn(async () => reply({ status: 403, err: 'Invalid token' }, false, 403));
    await expect(
      exportAssets({ file: 'FILE', nodes: { 'assets/figma/bell.svg': '1:2' } }, { token: 't', fetch: denied }),
    ).rejects.toThrow('피그마 이미지 요청이 실패했습니다 (403)');
  });

  it('assets 폴더 밖이나 모르는 형식에는 쓰지 않는다', async () => {
    const fetch = jest.fn();
    await expect(
      exportAssets({ file: 'FILE', nodes: { '.github/workflows/x.svg': '1:2' } }, { token: 't', fetch }),
    ).rejects.toThrow('.github/workflows/x.svg: assets 폴더 안의 파일만 받을 수 있습니다');
    await expect(
      exportAssets({ file: 'FILE', nodes: { 'assets/../x.svg': '1:2' } }, { token: 't', fetch }),
    ).rejects.toThrow('assets 폴더 안의 파일만');
    await expect(
      exportAssets({ file: 'FILE', nodes: { 'assets/figma/x.webp': '1:2' } }, { token: 't', fetch }),
    ).rejects.toThrow('assets/figma/x.webp: svg, png, jpg, pdf 파일만 받을 수 있습니다');
    expect(fetch).not.toHaveBeenCalled();
  });
});
