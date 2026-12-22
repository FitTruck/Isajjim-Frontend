import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('react-native', () => ({ Platform: { OS: 'web' }, Alert: { alert: jest.fn() } }));

const { Alert, Platform } = require('react-native');
const { showAlert } = require('../alert');

describe('showAlert', () => {
  const original = (globalThis as any).window;
  const browser = jest.fn();
  beforeEach(() => {
    jest.clearAllMocks();
    (globalThis as any).window = { alert: browser };
  });
  afterEach(() => { (globalThis as any).window = original; });

  it('uses the browser dialog on the web, then continues', () => {
    Platform.OS = 'web';
    const onClose = jest.fn(() => { expect(browser).toHaveBeenCalledTimes(1); });
    showAlert('알림', '업체명을 입력해주세요.', onClose);
    expect(browser).toHaveBeenCalledWith('알림\n\n업체명을 입력해주세요.');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('uses the native alert in the app and waits for the button', () => {
    Platform.OS = 'ios';
    const onClose = jest.fn();
    showAlert('알림', '이미 신청 내역이 존재해요.', onClose);
    expect(browser).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith('알림', '이미 신청 내역이 존재해요.', [{ text: '확인', onPress: onClose }]);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps the default button when nothing follows', () => {
    Platform.OS = 'android';
    showAlert('오류', '실패');
    expect(Alert.alert).toHaveBeenCalledWith('오류', '실패', undefined);
  });
});
