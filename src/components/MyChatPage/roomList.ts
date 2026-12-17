import AsyncStorage from '@react-native-async-storage/async-storage';
import { getPdfLink } from './conversation';
import { ChatRoom } from '../../types/chat';
import { getMyUserId } from '../../auth/tokenStorage';

// The room API has no delete endpoint. Keep the last visible timestamp only,
// so a new message brings the conversation back on this device.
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

export function filterRooms(rooms: ChatRoom[], hidden: HiddenRooms, search = '') {
  const q = search.trim().toLowerCase();
  return rooms.filter(room => hidden[room.roomId] !== (room.lastMessageAt ?? '') && (
    !q || room.target.name.toLowerCase().includes(q) || preview(room.lastMessageContent).toLowerCase().includes(q)
  ));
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
