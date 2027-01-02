import { expect, it } from '@jest/globals';
import type { ChatMessage } from '../../../domain/chat/chat';
import { recentConversation } from '../lib/agreement';

const since = '2026-12-24T13:00:00';
const message: ChatMessage = {
  messageId: 1, roomId: 8, senderId: 51, content: '책장도 옮길까요?', type: 'TEXT', createdAt: since,
};

it('요청 이후 해당 고객과 업체가 이 방에서 주고받은 글만 시간순으로 요약한다', () => {
  const messages: ChatMessage[] = [
    { ...message, messageId: 6, senderId: 7, content: '네' },
    { ...message, messageId: 5, roomId: 9 },
    { ...message, messageId: 4, senderId: 9 },
    { ...message, messageId: 3, type: 'IMAGE', content: 'https://photo' },
    { ...message, messageId: 2, createdAt: '2026-11-20T18:00:00' },
    message,
  ];
  expect(recentConversation(messages, 8, 51, 7, since)).toBe('업체: 책장도 옮길까요?\n고객: 네');
  expect(recentConversation(messages, 8, 51, 7, '')).toBe('');
});
