import AsyncStorage from '@react-native-async-storage/async-storage';
import { getPdfLink } from './conversation';
import { ChatRoom } from '../../types/chat';
import { getMyUserId } from '../../auth/tokenStorage';

export type HiddenRooms = Record<number, string>;
const key = () => 'hiddenRooms:' + (getMyUserId() ?? 'guest');

export async function readHiddenRooms(): Promise<HiddenRooms> {
  try {
    return JSON.parse(await AsyncStorage.getItem(key()) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

export async function hideRooms(rooms: ChatRoom[]) {
  const storageKey = key();
  const hidden = await readHiddenRooms();
  rooms.forEach(room => { hidden[room.roomId] = room.lastMessageAt ?? ''; });
  await AsyncStorage.setItem(storageKey, JSON.stringify(hidden));
  return hidden;
}

// 소켓과 DB에서 같은 메시지 시각의 소수점 자릿수가 다를 수 있다.
const messageTime = (iso?: string) => iso ? Date.parse(iso) : 0;

export function mergeRoomList(current: ChatRoom[], incoming: ChatRoom[]) {
  const byId = new Map(current.map(room => [room.roomId, room]));
  return incoming.map(room => {
    const latest = byId.get(room.roomId);
    if (!latest || messageTime(latest.lastMessageAt) <= messageTime(room.lastMessageAt)) return room;
    const { lastMessageAt, lastMessageContent, unreadCount } = latest;
    return { ...room, lastMessageAt, lastMessageContent, unreadCount };
  }).sort((a, b) => (b.lastMessageAt ?? '').localeCompare(a.lastMessageAt ?? ''));
}

export function visibleRooms(rooms: ChatRoom[], hidden: HiddenRooms) {
  return rooms.filter(room => room.myRole !== 'PARTNER' && (
    hidden[room.roomId] == null || messageTime(hidden[room.roomId]) !== messageTime(room.lastMessageAt)
  ));
}

export function matchesRoom(room: ChatRoom, query: string) {
  return !query || room.target.name.toLowerCase().includes(query) ||
    preview(room.lastMessageContent).toLowerCase().includes(query);
}

export function preview(content = '') {
  const attachment = getPdfLink(content);
  if (attachment) return attachment.name;
  return /^https?:\/\/\S+$/.test(content) ? '사진' : content ?? '';
}

export function formatTime(iso?: string) {
  if (!iso) return '';
  const minutes = Math.floor((Date.now() - Date.parse(iso)) / 60_000);
  if (!Number.isFinite(minutes)) return '';
  if (minutes < 1) return '방금';
  if (minutes < 60) return minutes + '분 전';
  if (minutes < 1440) return Math.floor(minutes / 60) + '시간 전';
  const days = Math.floor(minutes / 1440);
  if (days < 30) return days + '일 전';
  if (days < 365) return Math.floor(days / 30) + '개월 전';
  return Math.floor(days / 365) + '년 전';
}
