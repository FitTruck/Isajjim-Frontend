import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { ChatRoom } from '../../../domain/chat/chat';
import { getMessages } from '../api/chatApi';
import { getMyUserId } from '../../../shared/session/tokenStorage';
import { hideRooms, matchesRoom, mergeRoomList, preview, readHiddenRooms, searchHistory, visibleRooms } from '../lib/roomList';

jest.mock('../../../shared/session/tokenStorage', () => ({ getMyUserId: jest.fn() }));
jest.mock('../api/chatApi', () => ({ getMessages: jest.fn(), MESSAGE_PAGE_SIZE: 30 }));
jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    getItem: async (key: string) => store.get(key) ?? null,
    setItem: async (key: string, value: string) => store.set(key, value),
  };
});

const room: ChatRoom = {
  roomId: 1, creatorId: 3, targetId: 8, target: { name: '한결익스프레스' }, myRole: 'CUSTOMER',
  lastMessageContent: '사진을 확인했습니다', lastMessageAt: '2026-12-20T09:32:00', unreadCount: 1,
};

beforeEach(() => {
  jest.mocked(getMyUserId).mockReturnValue(3);
  jest.mocked(getMessages).mockReset();
});

describe('고객 채팅 목록', () => {
  it('업체로 참여한 채팅을 표시하지 않는다', () => {
    expect(visibleRooms([room, { ...room, roomId: 2, myRole: 'PARTNER' }], {})).toEqual([room]);
  });

  it('늦은 목록 응답은 새 메시지를 유지하고 같은 메시지의 읽음 처리는 반영한다', () => {
    const latest = { ...room, lastMessageAt: '2026-12-20T09:35:00', lastMessageContent: '가능해요', unreadCount: 2 };
    const other = { ...room, roomId: 2, lastMessageAt: '2026-12-20T09:34:00' };
    expect(mergeRoomList([latest], [other, room])).toEqual([latest, other]);
    const read = { ...latest, unreadCount: 0 };
    expect(mergeRoomList([latest], [read])).toEqual([read]);
    const socket = { ...latest, lastMessageAt: '2026-12-20T09:35:00.123456789' };
    const stored = { ...read, lastMessageAt: '2026-12-20T09:35:00.123456' };
    expect(mergeRoomList([socket], [stored])).toEqual([stored]);
    expect(visibleRooms([stored], { 1: socket.lastMessageAt })).toEqual([]);
  });

  it('삭제한 대화는 내 목록에서만 사라지고 새 메시지가 오면 다시 보인다', async () => {
    const empty = { ...room, roomId: 2, lastMessageAt: undefined };
    await hideRooms([room, empty]);
    const hidden = await readHiddenRooms();
    expect(visibleRooms([room, empty], hidden)).toEqual([]);
    const latest = { ...room, lastMessageAt: '2026-12-20T09:33:00' };
    expect(visibleRooms([latest], hidden)).toEqual([latest]);
    jest.mocked(getMyUserId).mockReturnValue(4);
    expect(visibleRooms([room], await readHiddenRooms())).toEqual([room]);
  });

  it('업체명과 마지막 대화, 첨부파일 이름을 검색한다', () => {
    expect(matchesRoom(room, '익스프레스')).toBe(true);
    expect(matchesRoom(room, '사진')).toBe(true);
    expect(matchesRoom(room, '다른 대화')).toBe(false);
    expect(matchesRoom({ ...room, lastMessageContent: 'https://example.org/QUOTE.pdf' }, 'quote')).toBe(true);
    expect(preview('https://example.org/photo.jpg')).toBe('사진');
  });

  it('검색을 제출하면 최근 다섯 방에서만 한 페이지씩 읽고 기존 결과는 건너뛴다', async () => {
    const rooms = Array.from({ length: 8 }, (_, i) => ({ ...room, roomId: i + 1 }));
    rooms[0].target = { name: '트럭이사' };
    jest.mocked(getMessages).mockImplementation(async roomId => ({
      messages: [{
        roomId, messageId: 7, senderId: 3, createdAt: '2026-12-10T10:00:00', type: 'TEXT',
        content: roomId === 4 ? '트럭 한 대' : '안녕하세요',
      }],
      page: 0, size: 30, hasNext: true,
    }));
    const controller = new AbortController();
    expect(await searchHistory(rooms, '트럭', controller.signal)).toEqual({ 4: '트럭 한 대' });
    expect(jest.mocked(getMessages).mock.calls).toEqual([2, 3, 4, 5].map(id => [id, 0, 30, controller.signal]));
    controller.abort();
    expect(await searchHistory(rooms, '트럭', controller.signal)).toEqual({});
    expect(getMessages).toHaveBeenCalledTimes(4);
  });
});
