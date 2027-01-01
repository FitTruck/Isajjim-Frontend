/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import React from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { mockScreenEnvironment } from '../../../testing/screen';

const setBlocked = jest.fn<() => Promise<void>>();
const onBlocked = jest.fn();
const onClose = jest.fn();

function show() {
  jest.resetModules();
  mockScreenEnvironment();
  jest.doMock('../../../api/chatApi', () => ({ setBlocked }));
  const RoomMenu = require('../RoomMenu').default;
  render(
    <RoomMenu
      roomId={5}
      blockedByMe={false}
      initial="block"
      onClose={onClose}
      onBlocked={onBlocked}
      onNotificationSettings={() => {}}
      onLeft={() => {}}
    />,
  );
}

describe('상대 차단', () => {
  beforeEach(() => {
    [setBlocked, onBlocked, onClose].forEach(fn => fn.mockReset());
  });

  it('연달아 눌러도 한 번만 차단하고 창을 닫는다', async () => {
    setBlocked.mockResolvedValue();
    show();
    const confirm = screen.getByRole('button', { name: '차단하기' });
    await act(async () => {
      confirm.click();
      confirm.click();
    });
    expect(setBlocked.mock.calls).toEqual([[5, true]]);
    expect(onBlocked.mock.calls).toEqual([[true]]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('실패하면 알린다', async () => {
    setBlocked.mockRejectedValue(new Error('offline'));
    show();
    await act(async () => {
      screen.getByRole('button', { name: '차단하기' }).click();
    });
    expect(screen.getByText('차단하지 못했어요')).toBeTruthy();
    expect(onBlocked).not.toHaveBeenCalled();
  });

  it('차단하는 중에 화면을 떠나면 뒤늦은 결과를 알리지 않는다', async () => {
    let finish = () => {};
    setBlocked.mockImplementation(
      () =>
        new Promise(resolve => {
          finish = resolve;
        }),
    );
    show();
    await act(async () => {
      screen.getByRole('button', { name: '차단하기' }).click();
    });
    cleanup();
    await act(async () => finish());
    expect(onBlocked).not.toHaveBeenCalled();
  });
});
