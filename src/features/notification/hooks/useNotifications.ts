import { useCallback, useEffect, useRef, useState } from 'react';
import { getNotifications, markNotificationRead, type AppNotification } from '../api/notificationApi';
import { appendPage, refreshPage, setRead } from '../lib/notificationList';

type Loading = 'first' | 'refresh' | 'more';

export function useNotifications() {
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState<Loading | null>('first');
  const [failed, setFailed] = useState<Loading | null>(null);
  const nextPage = useRef(0);
  // 화면을 떠났거나 더 새로운 요청이 있으면 이전 응답은 버린다.
  const request = useRef(0);
  const busy = useRef<Loading | null>(null);
  const marking = useRef(new Set<number>());

  const load = useCallback(async (kind: Loading) => {
    const id = ++request.current;
    busy.current = kind;
    setLoading(kind);
    setFailed(null);
    const page = kind === 'more' ? nextPage.current : 0;
    try {
      const result = await getNotifications(page);
      if (id !== request.current) return;
      nextPage.current = page + 1;
      setItems(prev => kind === 'more'
        ? appendPage(prev ?? [], result.notifications)
        : refreshPage(prev ?? [], result.notifications));
      setHasNext(result.hasNext);
    } catch {
      if (id !== request.current) return;
      setFailed(kind);
    }
    busy.current = null;
    setLoading(null);
  }, []);

  useEffect(() => {
    void load('first');
    return () => { request.current += 1; };
  }, [load]);

  const retry = () => { if (!busy.current) void load('first'); };
  const refresh = () => { if (busy.current !== 'refresh') void load('refresh'); };
  const loadMore = () => { if (hasNext && !busy.current) void load('more'); };

  const markRead = async ({ notificationId, read }: AppNotification) => {
    if (read || marking.current.has(notificationId)) return;
    marking.current.add(notificationId);
    const update = (value: boolean) => setItems(prev => prev && setRead(prev, notificationId, value));
    update(true);
    try { await markNotificationRead(notificationId); }
    catch { update(false); }
    finally { marking.current.delete(notificationId); }
  };

  return { items, loading, failed, retry, refresh, loadMore, markRead, dismissFailure: () => setFailed(null) };
}
