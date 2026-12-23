import type { ChatMessage, ChatMessagePageResponse } from '../../types/chat';

export interface MessageHistory {
  messages: ChatMessage[]; // 오래된 순
  nextPage?: number;
  syncedId: number; // 서버에서 조회해 빠진 메시지가 없다고 확인한 마지막 ID
}

export const EMPTY_HISTORY: MessageHistory = { messages: [], syncedId: 0 };

function merge(messages: ChatMessage[], added: ChatMessage[]) {
  const known = new Set(messages.map(m => m.messageId));
  const fresh = added.filter(m => !known.has(m.messageId));
  return fresh.length ? [...messages, ...fresh].sort((a, b) => a.messageId - b.messageId) : messages;
}

export function addMessage(history: MessageHistory, message: ChatMessage): MessageHistory {
  return { ...history, messages: merge(history.messages, [message]) };
}

export function syncLatestPage(history: MessageHistory, page: ChatMessagePageResponse): MessageHistory {
  if (!page.messages.length) return history;
  const newest = page.messages[0].messageId;
  const oldest = page.messages[page.messages.length - 1].messageId;
  if (oldest <= history.syncedId) {
    return {
      ...history,
      messages: merge(history.messages, page.messages),
      syncedId: Math.max(history.syncedId, newest),
    };
  }
  // 처음 열었거나 놓친 메시지가 한 페이지를 넘으면, 중간이 비지 않도록 이 페이지부터 다시 쌓는다.
  return {
    messages: merge(history.messages.filter(m => m.messageId > oldest), page.messages),
    nextPage: page.hasNext ? page.page + 1 : undefined,
    syncedId: newest,
  };
}

export function addOlderPage(history: MessageHistory, page: ChatMessagePageResponse): MessageHistory {
  if (page.page !== history.nextPage) return history; // 요청한 사이에 목록을 다시 쌓았다.
  return {
    ...history,
    messages: merge(history.messages, page.messages),
    nextPage: page.hasNext ? page.page + 1 : undefined,
  };
}
