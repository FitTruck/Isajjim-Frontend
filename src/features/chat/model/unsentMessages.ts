import { getMyUserId, subscribeUserChange } from '../../../shared/session/tokenStorage';
import type { ChatMessage } from '../../../domain/chat/chat';
import type { ConversationMessage } from '../../../domain/chat/conversation';

const EMPTY: ConversationMessage[] = [];
const listeners = new Set<() => void>();
let rooms: ReadonlyMap<number, ConversationMessage[]> = new Map();
let nextId = -2;

function update(next: ReadonlyMap<number, ConversationMessage[]>) {
  rooms = next;
  listeners.forEach(listener => listener());
}

export function subscribeUnsent(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function getUnsent(roomId?: number): ConversationMessage[] {
  return (roomId != null && rooms.get(roomId)) || EMPTY;
}

export function addUnsent(roomId: number, content: string, type: ChatMessage['type']) {
  const message: ConversationMessage = {
    messageId: nextId--, roomId, content, type, senderId: getMyUserId() ?? 0,
    createdAt: new Date().toISOString(), failed: true,
  };
  update(new Map(rooms).set(roomId, [...getUnsent(roomId), message]));
}

export function removeUnsent(roomId: number, messageId: number) {
  update(new Map(rooms).set(roomId, getUnsent(roomId).filter(m => m.messageId !== messageId)));
}

subscribeUserChange(() => update(new Map()));
