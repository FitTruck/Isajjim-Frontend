import type { ChatMessage } from '../../../domain/chat/chat';

/** 같은 업체와 예전 이사를 이야기한 내용이나 사진 링크는 포함하지 않는다. */
export function recentConversation(messages: ChatMessage[], roomId: number, partnerId: number, userId: number, since: string) {
  const start = Date.parse(since);
  return messages
    .filter(item => item.roomId === roomId && item.type === 'TEXT' && item.content.trim()
      && (item.senderId === userId || item.senderId === partnerId) && Date.parse(item.createdAt) >= start)
    .sort((a, b) => a.messageId - b.messageId)
    .map(item => (item.senderId === userId ? '고객: ' : '업체: ') + item.content.trim())
    .join('\n');
}
