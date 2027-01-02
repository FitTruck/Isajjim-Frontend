import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { getRooms } from '../api/chatApi';
import { chatSocket } from '../api/chatSocket';
import { getMyUserId, subscribeSession } from '../../../shared/session/tokenStorage';
import type { ChatRoom } from '../../../domain/chat/chat';
import { type HiddenRooms, mergeRoomList, readHiddenRooms, visibleRooms } from '../lib/roomList';

interface RoomList {
  visible: ChatRoom[];
  state: 'loading' | 'loaded' | 'error';
  setHidden: (hidden: HiddenRooms) => void;
  retry: () => void;
}

export const ChatRoomsContext = createContext<RoomList | null>(null);

export function useChatRooms() {
  const list = useContext(ChatRoomsContext);
  if (!list) throw new Error('채팅 목록은 탭 화면 안에서만 사용할 수 있습니다.');
  return list;
}

// 탭 배지와 채팅 목록이 같은 방과 읽음 상태를 사용한다.
export function useRoomList(enabled: boolean, viewingChat: boolean): RoomList {
  const userId = useSyncExternalStore(subscribeSession, getMyUserId);
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [hidden, setHidden] = useState<HiddenRooms>({});
  const [state, setState] = useState<RoomList['state']>('loading');
  const roomIds = useRef(new Set<number>());
  const [revision, setRevision] = useState(0);

  const [owner, setOwner] = useState(userId);
  if (owner !== userId) {
    setOwner(userId);
    setRooms([]);
    setHidden({});
    setState('loading');
  }

  useEffect(() => { roomIds.current.clear(); }, [userId]);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    Promise.all([getRooms(), readHiddenRooms()]).then(([data, stored]) => {
      if (!active) return;
      roomIds.current = new Set(data.map(room => room.roomId));
      setRooms(current => mergeRoomList(current, data));
      setHidden(current => ({ ...stored, ...current }));
      setState('loaded');
    }).catch(() => { if (active) setState('error'); });
    return () => { active = false; };
  }, [enabled, viewingChat, userId, revision]);

  useEffect(() => {
    if (!enabled || !userId) return;
    let subscribed = false;
    return chatSocket.subscribe('/sub/user/' + userId, update => {
      if (update.myRole === 'PARTNER') return;
      const { roomId, lastMessageContent, lastMessageAt, unreadCount } = update;
      if (!roomIds.current.has(roomId)) {
        setRevision(n => n + 1);
        return;
      }
      setRooms(current => current.map(r => r.roomId === roomId
        ? { ...r, lastMessageContent, lastMessageAt, unreadCount }
        : r
      ).sort((a, b) => (b.lastMessageAt ?? '').localeCompare(a.lastMessageAt ?? '')));
    }, () => {
      // 재연결 중 놓친 메시지는 서버에서 다시 읽는다.
      if (subscribed) setRevision(n => n + 1);
      subscribed = true;
    });
  }, [enabled, userId]);

  return {
    visible: visibleRooms(rooms, hidden), state,
    setHidden: next => { if (userId === getMyUserId()) setHidden(next); },
    retry: () => { setState('loading'); setRevision(n => n + 1); },
  };
}
