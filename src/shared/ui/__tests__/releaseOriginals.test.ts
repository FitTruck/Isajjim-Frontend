import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Platform } from 'react-native';
import { Image } from 'expo-image';
import { releaseOriginals } from '../releaseOriginals';

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
jest.mock('expo-image', () => ({ Image: { clearMemoryCache: jest.fn() } }));

const clear = jest.mocked(Image.clearMemoryCache);

describe('releaseOriginals', () => {
  beforeEach(() => {
    clear.mockReset().mockResolvedValue(true);
  });

  it('iOS에서 원본 사진 캐시를 비운다', () => {
    Platform.OS = 'ios';
    releaseOriginals();
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it.each(['android', 'web'] as const)('%s에서는 캐시를 그대로 둔다', os => {
    Platform.OS = os;
    releaseOriginals();
    expect(clear).not.toHaveBeenCalled();
  });

  it('비우지 못해도 화면을 멈추지 않는다', async () => {
    Platform.OS = 'ios';
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    clear.mockRejectedValue(new Error('no module'));
    expect(releaseOriginals).not.toThrow();
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
