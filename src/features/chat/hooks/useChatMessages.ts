import { useEffect, useState } from 'react';
import { createOrGetRoom, getMessages, markRead } from '../api/chatApi';
import { chatSocket } from '../api/chatSocket';
import type { ChatMessage, ChatRoom } from '../../../domain/chat/chat';
import { addMessage, addOlderPage, EMPTY_HISTORY, syncLatestPage } from '../lib/messageHistory';

interface Options {
  roomId?: number;
  targetId?: number;
  enabled: boolean;
}

export function useChatMessages({ roomId: initialId, targetId, enabled }: Options) {
  const [room, setRoom] = useState<ChatRoom>();
  const [history, setHistory] = useState(EMPTY_HISTORY);
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [revision, setRevision] = useState(0);
  const [isLoadingMore, setLoadingMore] = useState(false);
  const roomId = initialId || room?.roomId;

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let unsubscribe: (() => void) | undefined;
    const fail = () => { if (active) setStatus('error'); };

    const listen = (id: number) => {
      const read = () => { markRead(id).catch(() => {}); };
      const sync = async () => {
        const page = await getMessages(id);
        if (!active) return;
        setHistory(prev => syncLatestPage(prev, page));
        setStatus('loaded');
        read();
      };
      const receive = (message: ChatMessage) => {
        setHistory(prev => addMessage(prev, message));
        read();
      };
      unsubscribe = chatSocket.subscribe('/sub/chat/rooms/' + id, receive, () => { sync().catch(fail); });
      if (!chatSocket.connected) sync().catch(fail);
    };

    const open = async () => {
      if (initialId) return listen(initialId);
      if (!targetId) throw new Error('Missing chat room');
      const opened = await createOrGetRoom(targetId);
      if (!active) return;
      setRoom(opened);
      listen(opened.roomId);
    };

    setHistory(EMPTY_HISTORY);
    setStatus('loading');
    open().catch(fail);
    return () => { active = false; unsubscribe?.(); };
  }, [initialId, targetId, enabled, revision]);

  const loadMore = async () => {
    if (!roomId || isLoadingMore || history.nextPage == null) return;
    setLoadingMore(true);
    try {
      const page = await getMessages(roomId, history.nextPage);
      setHistory(prev => addOlderPage(prev, page));
    } finally {
      setLoadingMore(false);
    }
  };

  return {
    roomId, target: room?.target, messages: history.messages, status,
    hasMore: history.nextPage != null, isLoadingMore, loadMore,
    retry: () => setRevision(n => n + 1),
  };
}
