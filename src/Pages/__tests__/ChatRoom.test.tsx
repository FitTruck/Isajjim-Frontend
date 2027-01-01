/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { mockNavigation, mockScreenEnvironment, Navigation } from '../../testing/screen';

type Send = (roomId: number, content: string, type: string, failed: () => void) => void;
const send = jest.fn<Send>();
const retry = jest.fn();
const pick = jest.fn<() => Promise<object>>();
const presign = jest.fn<(names: string[]) => Promise<{ presignedUrl: string; fileUrl: string }[]>>();
const upload = jest.fn<(url: string, uri: string, type: string) => Promise<void>>();
const prepare = jest.fn<(photo: { localUri: string }) => Promise<object>>();
let chat: Record<string, unknown>;
let room: Record<string, unknown>;
let navigation: Navigation;

const message = (messageId: number, senderId: number, content: string) => ({
  messageId, roomId: 5, senderId, content, type: 'TEXT', createdAt: `2026-12-26T10:0${messageId}:00`,
});

async function show(params: Record<string, unknown> = { roomId: 5, targetName: '한결익스프레스' }) {
  jest.resetModules();
  navigation = mockNavigation();
  mockScreenEnvironment(navigation);
  jest.doMock('../../components/MyChatPage/useChatMessages', () => ({ useChatMessages: () => chat }));
  jest.doMock('../../api/chatSocket', () => ({ chatSocket: { send } }));
  jest.doMock('../../api/chatApi', () => ({ getChatPresignedUrls: presign, getRooms: async () => [], getRoom: async () => room, MESSAGE_PAGE_SIZE: 30 }));
  jest.doMock('../../api/uploadFile', () => ({ uploadFile: upload }));
  jest.doMock('../../auth/tokenStorage', () => ({ getMyUserId: () => 1, subscribeUserChange: () => () => {} }));
  jest.doMock('expo-image-picker', () => ({ launchImageLibraryAsync: pick }));
  jest.doMock('../../components/MainPage/shrinkPhoto', () => ({ preparePhoto: prepare, uploadExtension: () => '.jpg' }));
  jest.doMock('expo-media-library', () => ({}));
  jest.doMock('expo-file-system/legacy', () => ({}));
  jest.doMock('../../components/common/ImageViewerModal', () => ({ __esModule: true, default: () => null }));
  const ChatRoom = require('../ChatRoom').default;
  render(<ChatRoom navigation={navigation} route={{ key: 'ChatRoom', name: 'ChatRoom', params }} />);
  await act(async () => {});
}

const button = (name: string) => screen.getByRole('button', { name });

function type(text: string) {
  fireEvent.change(screen.getByLabelText('메시지 입력'), { target: { value: text } });
}

describe('채팅방 화면', () => {
  beforeEach(() => {
    [send, retry, pick, presign, upload, prepare].forEach(fn => fn.mockReset());
    prepare.mockImplementation(async ({ localUri }) => ({ localUri: `clean:${localUri}`, mimeType: 'image/jpeg' }));
    room = { roomId: 5, target: { userId: 2, name: '한결익스프레스' }, blockedByMe: false };
    chat = {
      roomId: 5, target: { name: '한결익스프레스' }, status: 'loaded', hasMore: false, isLoadingMore: false,
      loadMore: jest.fn(), retry,
      messages: [message(1, 2, '안녕하세요, 견적 문의 감사합니다'), message(2, 1, '언제 방문 가능하세요?')],
    };
  });

  it('주고받은 메시지와 상대 이름을 보여 준다', async () => {
    await show();
    expect(screen.getByText('안녕하세요, 견적 문의 감사합니다')).toBeTruthy();
    expect(screen.getByText('언제 방문 가능하세요?')).toBeTruthy();
    expect(screen.getAllByText('한결익스프레스').length).toBeGreaterThan(0);
  });

  it('채팅방을 불러오지 못하면 다시 시도할 수 있다', async () => {
    chat = { ...chat, status: 'error', messages: [] };
    await show();
    expect(screen.getByText('채팅방을 불러오지 못했어요')).toBeTruthy();
    fireEvent.click(button('다시 시도'));
    expect(retry).toHaveBeenCalled();
  });

  it('입력한 메시지를 소켓으로 보낸다', async () => {
    await show();
    type('내일 오후 2시 괜찮아요');
    fireEvent.click(button('메시지 보내기'));
    expect(send).toHaveBeenCalledWith(5, '내일 오후 2시 괜찮아요', 'TEXT', expect.any(Function));
    expect((screen.getByLabelText('메시지 입력') as HTMLTextAreaElement).value).toBe('');
  });

  it('보내지 못한 메시지는 실패로 표시하고 다시 보낼 수 있다', async () => {
    send.mockImplementationOnce((_room, _content, _type, failed) => failed());
    await show();
    type('연결이 끊긴 메시지');
    act(() => { fireEvent.click(button('메시지 보내기')); });
    expect(screen.getByText('전송 실패')).toBeTruthy();
    fireEvent.click(button('메시지 다시 보내기'));
    expect(send).toHaveBeenLastCalledWith(5, '연결이 끊긴 메시지', 'TEXT', expect.any(Function));
    expect(screen.queryByText('전송 실패')).toBeNull();
  });

  it('고른 사진의 위치 정보를 지워 올린 뒤 사진 메시지로 보낸다', async () => {
    pick.mockResolvedValue({ canceled: false, assets: [
      { uri: 'file:///a.heic', fileName: 'a.heic', mimeType: 'image/heic' },
      { uri: 'file:///b.jpg', fileName: 'b.jpg', mimeType: 'image/jpeg' },
    ] });
    presign.mockResolvedValue([
      { presignedUrl: 'https://put/a', fileUrl: 'https://photo/a.jpg' },
      { presignedUrl: 'https://put/b', fileUrl: 'https://photo/b.jpg' },
    ]);
    upload.mockResolvedValue();
    await show();
    await act(async () => { fireEvent.click(button('사진 보내기')); });
    expect(presign).toHaveBeenCalledWith([expect.stringMatching(/-0\.jpg$/), expect.stringMatching(/-1\.jpg$/)]);
    expect(upload.mock.calls.map(call => call.slice(0, 3))).toEqual([
      ['https://put/a', 'clean:file:///a.heic', 'image/jpeg'], ['https://put/b', 'clean:file:///b.jpg', 'image/jpeg'],
    ]);
    expect(send.mock.calls.map(call => [call[1], call[2]])).toEqual([['https://photo/a.jpg', 'IMAGE'], ['https://photo/b.jpg', 'IMAGE']]);
  });

  it('사진을 올리지 못하면 알리고 메시지는 보내지 않는다', async () => {
    pick.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///a.jpg', fileName: 'a.jpg' }] });
    presign.mockRejectedValue(new Error('offline'));
    await show();
    await act(async () => { fireEvent.click(button('사진 보내기')); });
    expect(screen.getByText('사진을 보내지 못했어요. 다시 시도해 주세요.')).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
  });

  it('사진을 올리는 중에 채팅방을 나가면 보내지 않는다', async () => {
    pick.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///a.jpg', fileName: 'a.jpg' }] });
    presign.mockResolvedValue([{ presignedUrl: 'https://put/a', fileUrl: 'https://photo/a.jpg' }]);
    let finish = () => {};
    upload.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    await show();
    await act(async () => { fireEvent.click(button('사진 보내기')); });
    expect(upload).toHaveBeenCalled();
    cleanup();
    await act(async () => finish());
    expect(send).not.toHaveBeenCalled();
  });

  it('차단한 상대와의 방에서는 입력란 대신 차단 해제를 보여 준다', async () => {
    room = { ...room, blockedByMe: true };
    await show();
    expect(screen.getByText('차단한 상대와는 메시지를 주고받을 수 없어요')).toBeTruthy();
    expect(button('차단 해제')).toBeTruthy();
    expect(screen.queryByLabelText('메시지 입력')).toBeNull();
  });

  it('더 보기에서 알림 설정으로 간다', async () => {
    await show();
    fireEvent.click(button('더 보기'));
    fireEvent.click(button('알림 설정'));
    expect(navigation.navigate).toHaveBeenCalledWith('NotificationSettings');
  });
});
