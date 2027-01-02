import type { ChatMessage, ChatMessagePageResponse } from '../../../domain/chat/chat';

export interface MessageHistory {
  messages: ChatMessage[];
  nextPage?: number;
  syncedId: number;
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
  return {
    messages: merge(history.messages.filter(m => m.messageId > oldest), page.messages),
    nextPage: page.hasNext ? page.page + 1 : undefined,
    syncedId: newest,
  };
}

export function addOlderPage(history: MessageHistory, page: ChatMessagePageResponse): MessageHistory {
  if (page.page !== history.nextPage) return history;
  return {
    ...history,
    messages: merge(history.messages, page.messages),
    nextPage: page.hasNext ? page.page + 1 : undefined,
  };
}
