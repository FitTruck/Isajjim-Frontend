import { afterEach, describe, expect, it, jest } from '@jest/globals';

function play(OS: string, fails = false) {
  jest.resetModules();
  const answer = () => (fails ? Promise.reject(new Error('진동 없음')) : Promise.resolve());
  const selectionAsync = jest.fn(answer);
  const performAndroidHapticsAsync = jest.fn(answer);
  jest.doMock('react-native', () => ({ Platform: { OS } }));
  jest.doMock('expo-haptics', () => ({
    selectionAsync,
    performAndroidHapticsAsync,
    AndroidHaptics: { Virtual_Key: 'virtual-key' },
  }));
  require('../haptics').tabHaptic();
  return [selectionAsync.mock.calls.length, performAndroidHapticsAsync.mock.calls.length];
}

afterEach(() => {
  jest.dontMock('react-native');
  jest.dontMock('expo-haptics');
});

describe('메뉴를 바꿀 때의 햅틱', () => {
  it('기기에 맞는 햅틱을 한 번만 울리고 웹에서는 울리지 않는다', () => {
    expect([play('ios'), play('android'), play('web')]).toEqual([
      [1, 0],
      [0, 1],
      [0, 0],
    ]);
  });

  it('진동하지 못해도 오류를 내지 않는다', async () => {
    const unhandled = jest.fn();
    process.on('unhandledRejection', unhandled);
    play('ios', true);
    await new Promise(resolve => setTimeout(resolve, 20));
    process.off('unhandledRejection', unhandled);
    expect(unhandled).not.toHaveBeenCalled();
  });
});
