import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockPlatform = { OS: 'ios' };
jest.mock('react-native', () => ({ Platform: mockPlatform }));
jest.mock('expo-image-manipulator', () => ({ manipulateAsync: jest.fn(), SaveFormat: { JPEG: 'jpeg' } }));
jest.mock('../../../shared/api/uploadFile', () => ({ uploadFile: jest.fn() }));
jest.mock('react-native-sse', () => ({}));
jest.mock('../../../shared/config/Server', () => ({ BACKEND_DOMAIN: 'http://localhost:8080' }));
jest.mock('../../../shared/session/tokenStorage', () => ({ getAccessToken: () => null }));
jest.mock('../../../shared/api/axiosInstance', () => ({ __esModule: true, default: { post: jest.fn() } }));
jest.mock('@microsoft/fetch-event-source', () => ({ fetchEventSource: jest.fn() }));

const { manipulateAsync } = require('expo-image-manipulator');
const { uploadFile } = require('../../../shared/api/uploadFile');
const api = require('../../../shared/api/axiosInstance').default;
const { preparePhoto, shrunkSize, uploadExtension } = require('../lib/shrinkPhoto');
const { submitPhotos } = require('../lib/estimatePhotos');

const photo = (width: number, height: number, fileName = 'room.png') => ({
  fileName, mimeType: 'image/png', localUri: `file:///${fileName}`, width, height,
});

describe('업로드 전 사진 축소', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPlatform.OS = 'ios';
    manipulateAsync.mockResolvedValue({ uri: 'file:///small.jpg', width: 2048, height: 1536 });
  });

  it('긴 변만 2,048px로 줄이고 작은 사진은 키우지 않는다', () => {
    expect(shrunkSize(photo(8064, 6048))).toEqual({ width: 2048, height: 1536 });
    expect(shrunkSize(photo(3024, 4032))).toEqual({ width: 1536, height: 2048 });
    expect(shrunkSize(photo(10000, 1))).toEqual({ width: 2048, height: 1 });
    for (const [w, h] of [[2048, 1536], [1024, 682], [0, 0]]) expect(shrunkSize(photo(w, h))).toBeNull();
  });

  it('앱에서는 한 변만 지정해 비율을 지키고, 실제로 만들어진 크기를 돌려준다', async () => {
    await expect(preparePhoto(photo(8064, 6048))).resolves.toEqual({
      localUri: 'file:///small.jpg', mimeType: 'image/jpeg', width: 2048, height: 1536,
    });
    await preparePhoto(photo(3024, 4032));
    await preparePhoto(photo(1024, 682));
    expect(manipulateAsync.mock.calls.map(([, actions]: [string, unknown[]]) => actions))
      .toEqual([[{ resize: { width: 2048 } }], [{ resize: { height: 2048 } }], []]);
  });

  it('웹에서는 작은 사진도 다시 그려 위치 정보를 지운다', async () => {
    mockPlatform.OS = 'web';
    const drawImage = jest.fn();
    const canvas = {
      width: 0, height: 0, getContext: () => ({ fillRect: jest.fn(), drawImage }),
      toBlob: (done: (blob: Blob) => void) => done(new Blob(['redrawn'])),
    };
    class LoadedImage { onload = () => {}; set src(_uri: string) { this.onload(); } }
    Object.assign(globalThis, { window: { Image: LoadedImage }, document: { createElement: () => canvas } });
    const createObjectURL = jest.spyOn(URL, 'createObjectURL').mockReturnValue('blob:redrawn');
    try {
      await expect(preparePhoto(photo(1024, 682))).resolves.toEqual({
        localUri: 'blob:redrawn', mimeType: 'image/jpeg', width: 1024, height: 682,
      });
      expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 1024, 682);
    } finally {
      createObjectURL.mockRestore();
      Reflect.deleteProperty(globalThis, 'window');
      Reflect.deleteProperty(globalThis, 'document');
    }
  });

  it('브라우저가 열지 못하는 사진은 원본을 올린다', async () => {
    mockPlatform.OS = 'web';
    const { localUri, mimeType, width, height } = photo(0, 0, 'phone.heic');
    await expect(preparePhoto(photo(0, 0, 'phone.heic'))).resolves.toEqual({ localUri, mimeType, width, height });
  });

  it('파일 이름의 형식이 실제로 올리는 형식과 같다', () => {
    expect(uploadExtension(photo(1024, 682))).toBe('.jpg');
    mockPlatform.OS = 'web';
    expect(uploadExtension(photo(1024, 682))).toBe('.jpg');
    expect(uploadExtension(photo(8064, 6048))).toBe('.jpg');
    expect(uploadExtension(photo(0, 0, 'phone.heic'))).toBe('.heic');
    expect(uploadExtension(photo(10, 10, 'unnamed'))).toBe('.jpg');
  });

  it('줄인 사진을 올리고 그 크기를 결과 화면에 넘긴다', async () => {
    api.post
      .mockResolvedValueOnce({ data: { data: { urls: [{ presignedUrl: 'https://put', fileUrl: 'https://file' }] } } })
      .mockResolvedValueOnce({ data: { data: { estimateId: 7 } } });
    const { signal } = new AbortController();
    const created = await submitPhotos([photo(8064, 6048)], signal, () => {});
    expect(uploadFile).toHaveBeenCalledWith('https://put', 'file:///small.jpg', 'image/jpeg', signal);
    expect(created.images[0]).toMatchObject({ localUri: 'file:///small.jpg', width: 2048, height: 1536 });
  });
});
