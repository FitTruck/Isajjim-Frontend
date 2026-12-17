import type { ChatMessage } from '../../types/chat';

export interface ConversationMessage extends ChatMessage {
  failed?: boolean;
}

export interface MessageGroup {
  message: ConversationMessage;
  photos: string[];
  day?: string;
  time: string;
}

export function groupMessages(messages: ConversationMessage[]): MessageGroup[] {
  const groups: MessageGroup[] = [];
  let previous: ConversationMessage | undefined;
  for (const message of messages) {
    const created = new Date(message.createdAt);
    const last = groups.at(-1);
    const sameDay = previous && new Date(previous.createdAt).toDateString() === created.toDateString();
    const sameMinute = previous && Math.floor(Date.parse(previous.createdAt) / 60000) === Math.floor(created.getTime() / 60000);
    if (last && previous && sameMinute && previous.senderId === message.senderId && !message.failed && !previous.failed) {
      if (message.type === 'IMAGE' && last.photos.length > 0 && last.photos.length < 4) {
        last.photos.push(message.content);
        previous = message;
        continue;
      }
      last.time = '';
    }
    groups.push({
      message,
      photos: message.type === 'IMAGE' ? [message.content] : [],
      day: sameDay ? undefined : created.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' }),
      time: created.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' }),
    });
    previous = message;
  }
  return groups;
}

export function getPdfLink(content: string) {
  if (!/^https:\/\/\S+$/i.test(content)) return null;
  try {
    const url = new URL(content);
    if (!url.pathname.toLowerCase().endsWith('.pdf')) return null;
    return { name: decodeURIComponent(url.pathname.split('/').pop() ?? '견적서.pdf'), url };
  } catch {
    return null;
  }
}
