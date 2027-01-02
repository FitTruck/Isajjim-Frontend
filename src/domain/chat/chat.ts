import type { QuoteStatus } from '../quote/quote';

export interface ChatRoomTarget {
  online?: boolean;
  name: string;
  profileImageUrl?: string;
}

export interface ChatRoom {
  roomId: number;
  creatorId: number;
  targetId: number;
  target: ChatRoomTarget;
  lastMessageContent?: string;
  lastMessageAt?: string;
  unreadCount: number;
  myRole?: 'CUSTOMER' | 'PARTNER';
  blockedByMe?: boolean;
  quote?: ChatQuote | null;
}

export interface ChatQuote {
  quoteRequestId: number;
  /** CLOSED: 다른 업체가 선택됐거나, 예약되기 전에 요청이 취소된 견적 */
  status: QuoteStatus | 'CLOSED';
  movingDate: string;
  startArea: string;
  endArea: string;
  price: number;
}

export type ReportReason = 'ABUSE' | 'FRAUD' | 'OFF_APP_DEAL' | 'SPAM' | 'SEXUAL' | 'OTHER';

export interface ChatMessage {
  messageId: number;
  roomId: number;
  senderId: number;
  content: string;
  type: 'TEXT' | 'IMAGE';
  createdAt: string;
}

export interface ChatMessagePageResponse {
  messages: ChatMessage[];
  hasNext: boolean;
  page: number;
  size: number;
}

export interface PresignedUrlItem {
  presignedUrl: string;
  fileUrl: string;
  key: string;
}
