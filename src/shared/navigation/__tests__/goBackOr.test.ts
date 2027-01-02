import { expect, it, jest } from '@jest/globals';
import { goBackOr } from '../goBackOr';

const navigationWith = (canGoBack: boolean) => ({
  canGoBack: () => canGoBack,
  goBack: jest.fn(),
  replace: jest.fn(),
});

it('이전 화면이 있으면 이전 화면으로 간다', () => {
  const navigation = navigationWith(true);
  goBackOr(navigation, 'Main');
  expect(navigation.goBack).toHaveBeenCalled();
  expect(navigation.replace).not.toHaveBeenCalled();
});

it('이전 화면이 없으면 정해 둔 화면으로 바꾼다', () => {
  const navigation = navigationWith(false);
  goBackOr(navigation, 'Settings');
  expect(navigation.goBack).not.toHaveBeenCalled();
  expect(navigation.replace).toHaveBeenCalledWith('Settings');
});
