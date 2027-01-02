import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const platform = { OS: 'ios' };
const openURL = jest.fn<(url: string) => Promise<void>>();
const ask = jest.fn<() => Promise<{ granted: boolean }>>();
const download = jest.fn<(from: string, to: string) => Promise<{ status: number }>>();
const store = jest.fn<(uri: string) => Promise<void>>();
const remove = jest.fn<(uri: string) => Promise<void>>();

jest.doMock('react-native', () => ({ Platform: platform, Linking: { openURL: (url: string) => openURL(url) } }));
jest.doMock('expo-media-library', () => ({
  requestPermissionsAsync: () => ask(),
  saveToLibraryAsync: (uri: string) => store(uri),
}));
jest.doMock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  downloadAsync: (from: string, to: string) => download(from, to),
  deleteAsync: (uri: string) => remove(uri),
}));

const { savePhoto } = require('../lib/savePhoto') as typeof import('../lib/savePhoto');

describe('받은 사진 저장', () => {
  beforeEach(() => {
    platform.OS = 'ios';
    [openURL, ask, download, store, remove].forEach(fn => fn.mockReset());
    ask.mockResolvedValue({ granted: true });
    download.mockResolvedValue({ status: 200 });
    store.mockResolvedValue();
    remove.mockResolvedValue();
  });

  it('사진을 내려받아 앨범에 넣고 임시 파일을 지운다', async () => {
    expect(await savePhoto('https://photo/a.PNG?sig=1')).toBe('사진을 저장했어요.');
    const local = download.mock.calls[0][1];
    expect(local).toMatch(/^file:\/\/\/cache\/chat_\d+\.PNG$/);
    expect(store).toHaveBeenCalledWith(local);
    expect(remove).toHaveBeenCalledWith(local);
  });

  it('권한이 없으면 내려받지 않고 알린다', async () => {
    ask.mockResolvedValue({ granted: false });
    expect(await savePhoto('https://photo/a.jpg')).toBe('사진 저장 권한이 필요해요.');
    expect(download).not.toHaveBeenCalled();
  });

  it('내려받지 못하면 앨범에 넣지 않고 임시 파일을 지운다', async () => {
    download.mockResolvedValue({ status: 403 });
    expect(await savePhoto('https://photo/a.jpg')).toBe('사진을 저장하지 못했어요.');
    expect(store).not.toHaveBeenCalled();
    expect(remove).toHaveBeenCalled();
  });

  it('웹 주소가 아니면 열지 않는다', async () => {
    expect(await savePhoto('javascript:alert(1)')).toBe('사진을 저장하지 못했어요.');
    expect(ask).not.toHaveBeenCalled();
  });

  it('웹에서는 원본을 연다', async () => {
    platform.OS = 'web';
    openURL.mockResolvedValue();
    expect(await savePhoto('https://photo/a.jpg')).toBeUndefined();
    expect(openURL).toHaveBeenCalledWith('https://photo/a.jpg');
  });
});
