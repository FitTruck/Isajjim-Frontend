import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { readDroppedPhotos } from '../lib/droppedPhotos';

const file = (name: string, type = 'image/png') => ({ name, type }) as File;

class FakeImage {
  onload?: () => void;
  onerror?: () => void;
  naturalWidth = 4032;
  naturalHeight = 3024;
  set src(uri: string) {
    queueMicrotask(() => uri.includes('broken') ? this.onerror?.() : this.onload?.());
  }
}

describe('readDroppedPhotos', () => {
  const create = jest.spyOn(URL, 'createObjectURL');
  const revoke = jest.spyOn(URL, 'revokeObjectURL');
  const scope = globalThis as any;
  const original = scope.window;

  beforeEach(() => {
    create.mockReset().mockImplementation(value => `blob:${(value as File).name}`);
    revoke.mockReset().mockImplementation(() => {});
    scope.window = { Image: FakeImage };
  });
  afterEach(() => { scope.window = original; });

  it('파일을 문자열로 복사하지 않고 blob 주소로 넘긴다', async () => {
    await expect(readDroppedPhotos([file('a.png'), file('b.jpg', 'image/jpeg')])).resolves.toEqual([
      { fileName: 'a.png', mimeType: 'image/png', localUri: 'blob:a.png', width: 4032, height: 3024 },
      { fileName: 'b.jpg', mimeType: 'image/jpeg', localUri: 'blob:b.jpg', width: 4032, height: 3024 },
    ]);
    expect(revoke).not.toHaveBeenCalled();
  });

  it('한 장이라도 읽지 못하면 만든 주소를 모두 해제한다', async () => {
    await expect(readDroppedPhotos([file('a.png'), file('broken.png')])).rejects.toThrow('Unreadable image');
    expect(revoke.mock.calls.map(([uri]) => uri).sort()).toEqual(['blob:a.png', 'blob:broken.png']);
  });
});
