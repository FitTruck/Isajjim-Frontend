import { isAxiosError } from 'axios';
import api from '../../../shared/api/axiosInstance';
import { ChatRoom, ChatMessagePageResponse, PresignedUrlItem, ReportReason } from '../../../domain/chat/chat';

export const createOrGetRoom = async (targetId: number): Promise<ChatRoom> => {
  const res = await api.post('/api/v1/chat/rooms', { targetId });
  return res.data.data;
};

export const getRooms = async (): Promise<ChatRoom[]> => {
  const res = await api.get('/api/v1/chat/rooms', { params: { role: 'CUSTOMER' } });
  return res.data.data;
};

export const getRoom = async (roomId: number): Promise<ChatRoom> => {
  try {
    const res = await api.get(`/api/v1/chat/rooms/${roomId}`);
    return res.data.data;
  } catch (error) {
    // 방 상세 API가 없는 이전 서버에서도 채팅 목록의 상대 정보는 쓸 수 있다.
    if (isAxiosError(error) && error.response?.status === 404 && error.response.data?.code !== 'CHAT-001') {
      const room = (await getRooms()).find(item => item.roomId === roomId);
      if (room) return room;
    }
    throw error;
  }
};

export const setBlocked = async (roomId: number, blocked: boolean): Promise<void> => {
  const url = `/api/v1/chat/rooms/${roomId}/block`;
  await (blocked ? api.put(url) : api.delete(url));
};

export const reportRoom = async (roomId: number, reason: ReportReason, detail?: string): Promise<void> => {
  await api.post(`/api/v1/chat/rooms/${roomId}/reports`, { reason, detail });
};

export const MESSAGE_PAGE_SIZE = 30;

export const getMessages = async (
  roomId: number,
  page = 0,
  size = MESSAGE_PAGE_SIZE,
  signal?: AbortSignal,
): Promise<ChatMessagePageResponse> => {
  const res = await api.get(`/api/v1/chat/rooms/${roomId}/messages`, {
    params: { page, size }, signal,
  });
  return res.data.data;
};

export const markRead = async (roomId: number): Promise<void> => {
  await api.put(`/api/v1/chat/rooms/${roomId}/read`);
};

export const getChatPresignedUrls = async (
  fileNames: string[],
): Promise<PresignedUrlItem[]> => {
  const res = await api.post('/api/v1/presigned-url', {
    folder: 'CHAT',
    fileNames,
  });
  return res.data.data.urls;
};
