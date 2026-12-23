import { describe, expect, it, jest } from '@jest/globals';
import type { TabKey } from '../BottomTabBar';
import { openTab } from '../openTab';

describe('openTab', () => {
  it.each<[TabKey, string]>([
    ['home', 'Main'], ['estimate', 'MyEstimate'], ['chat', 'MyChat'],
    ['settings', 'Settings'], ['partner', 'PartnerSearch'],
  ])('%s 탭은 이미 열린 %s 화면이 있으면 그 화면으로 돌아간다', (tab, screen) => {
    const navigate = jest.fn();
    openTab({ navigate } as any, tab);
    expect(navigate.mock.calls).toEqual([[screen, undefined, { pop: true }]]);
  });
});
