import { expect, it, jest } from '@jest/globals';
import type { ChatRoom } from '../../../types/chat';
import { getMyUserId } from '../../../auth/tokenStorage';
import { visibleRooms, hideRooms, mergeRoomList, readHiddenRooms } from '../roomList';

jest.mock('../../../auth/tokenStorage', () => ({ getMyUserId: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    getItem: async (key: string) => store.get(key) ?? null,
    setItem: async (key: string, value: string) => store.set(key, value),
  };
});

it('숨긴 대화의 안 읽은 메시지는 내 목록에서만 빠지고 새 메시지가 오면 다시 보인다', async () => {
  const room: ChatRoom = {
    roomId: 1, creatorId: 3, targetId: 8, target: { name: '한결익스프레스' },
    lastMessageAt: '2026-12-20T09:32:00', unreadCount: 2,
  };
  jest.mocked(getMyUserId).mockReturnValue(3);
  await hideRooms([room]);
  const hidden = await readHiddenRooms();
  expect(visibleRooms([room], hidden)).toEqual([]);
  const latest = { ...room, lastMessageAt: '2026-12-20T09:33:00', unreadCount: 3 };
  expect(visibleRooms([latest], hidden)).toEqual([latest]);
  jest.mocked(getMyUserId).mockReturnValue(4);
  expect(visibleRooms([room], await readHiddenRooms())).toEqual([room]);
});

it('고객용 채팅 목록과 배지에서 업체로 받은 메시지는 제외한다', () => {
  const customer: ChatRoom = {
    roomId: 1, creatorId: 3, targetId: 8, target: { name: '한결익스프레스' },
    myRole: 'CUSTOMER', unreadCount: 2,
  };
  const visible = visibleRooms([customer, { ...customer, roomId: 2, myRole: 'PARTNER' }], {});
  expect(visible).toEqual([customer]);
});

it('늦은 목록 응답은 새 메시지를 유지하고 같은 메시지의 읽음 처리는 반영한다', () => {
  const room: ChatRoom = {
    roomId: 1, creatorId: 3, targetId: 8, target: { name: '한결익스프레스' },
    lastMessageAt: '2026-12-20T09:32:00', unreadCount: 1,
  };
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
