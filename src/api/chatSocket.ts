import 'text-encoding';
import { Client, IMessage, StompSubscription } from '@stomp/stompjs';
import { getAccessToken, subscribeUserChange } from '../auth/tokenStorage';
import { renewAccessToken } from '../auth/renewAccessToken';
import { BACKEND_DOMAIN } from '../utils/Server';

const WS_URL = BACKEND_DOMAIN.replace(/^https/, 'wss').replace(/^http/, 'ws') + '/ws/chat';

const SEND_TIMEOUT_MS = 8000;

type Handler = (body: any) => void;

interface Subscription {
  destination: string;
  handler: Handler;
  onSubscribed?: () => void;
  stompSub?: StompSubscription;
}

class ChatSocketManager {
  private client: Client | null = null;
  private subs = new Map<string, Subscription>();
  private sendQueue: { roomId: number; content: string; type: 'TEXT' | 'IMAGE' }[] = [];
  private counter = 0;
  private connectToken: string | null = null;

  constructor() {
    // Never deliver one user's queued messages through the next user's session.
    subscribeUserChange(() => this.disconnect());
  }

  private buildClient(): Client {
    return new Client({
      webSocketFactory: () => {
        const WS = WebSocket as any;
        return new WS(WS_URL, [], { headers: { 'User-Agent': 'IsajjimApp/1.0' } });
      },
      // Runs before every attempt, so reconnects use a token renewed in the meantime.
      beforeConnect: (client) => {
        this.connectToken = getAccessToken();
        client.connectHeaders = { Authorization: `Bearer ${this.connectToken}` };
      },
      reconnectDelay: 3000,
      forceBinaryWSFrames: true,
      appendMissingNULLonIncoming: true,
      debug: () => {}, // Never log frames with credentials or private messages.
      onConnect: () => {
        console.log('[WS] CONNECTED ✓');
        // 모든 구독 재등록 (최초 연결 + 재연결 모두 처리)
        this.subs.forEach((_, id) => this.doSubscribe(id));
        this.flushQueue();
        this.disconnectIfIdle();
      },
      onStompError: async (frame) => {
        console.error('[WS] STOMP ERROR:', frame.headers['message']);
        if ((frame.headers['message'] ?? '').includes('401')) {
          await this.refreshAndReconnect();
        }
      },
      onWebSocketError: (evt) => console.error('[WS] WebSocket ERROR:', evt),
      onDisconnect: () => {
        console.warn('[WS] DISCONNECTED → 3초 후 재연결 시도');
        // stompSub 참조 초기화 (재연결 시 onConnect에서 새로 등록됨)
        this.subs.forEach((sub, id) => {
          this.subs.set(id, { ...sub, stompSub: undefined });
        });
      },
      onWebSocketClose: (evt) =>
        console.warn('[WS] CLOSE | code:', (evt as CloseEvent).code),
    });
  }

  private ensureConnected(): void {
    if (this.client) return;
    this.client = this.buildClient();
    this.client.activate();
    console.log('[WS] activate()');
  }

  private doSubscribe(id: string): void {
    const sub = this.subs.get(id);
    if (!sub || !this.client?.connected) return;
    console.log('[WS] SUBSCRIBE →', sub.destination);
    const stompSub = this.client.subscribe(sub.destination, (frame: IMessage) => {
      try { sub.handler(JSON.parse(frame.body)); }
      catch (e) { console.error('[WS] 파싱 오류:', e); }
    });
    this.subs.set(id, { ...sub, stompSub });
    sub.onSubscribed?.();
  }

  get connected(): boolean {
    return this.client?.connected ?? false;
  }

  // destination: '/sub/chat/rooms/{roomId}' 또는 '/sub/user/{userId}'
  // onSubscribed: 처음 구독했을 때와 재연결로 다시 구독했을 때마다 부른다.
  subscribe(destination: string, handler: Handler, onSubscribed?: () => void): () => void {
    const id = `sub-${this.counter++}`;
    this.subs.set(id, { destination, handler, onSubscribed });

    if (this.connected) {
      this.doSubscribe(id);
    } else {
      this.ensureConnected();
    }

    return () => {
      const sub = this.subs.get(id);
      sub?.stompSub?.unsubscribe();
      this.subs.delete(id);
      this.disconnectIfIdle();
    };
  }

  private flushQueue(): void {
    if (!this.sendQueue.length) return;
    this.sendQueue.forEach(({ roomId, content, type }) => this.doPublish(roomId, content, type));
    this.sendQueue = [];
  }

  private doPublish(roomId: number, content: string, type: 'TEXT' | 'IMAGE'): void {
    const dest = `/pub/chat/rooms/${roomId}/messages`;
    console.log('[WS] SEND →', dest);
    this.client!.publish({ destination: dest, body: JSON.stringify({ content, type }) });
  }

  send(roomId: number, content: string, type: 'TEXT' | 'IMAGE' = 'TEXT', onTimeout?: () => void): void {
    if (!this.client?.connected) {
      console.warn('[WS] 미연결 → 큐 추가');
      const item = { roomId, content, type };
      this.sendQueue.push(item);
      this.ensureConnected();
      // Only retry messages that have not been published. Remove them
      // from the reconnect queue before offering a manual retry.
      setTimeout(() => {
        if (!this.sendQueue.includes(item)) return;
        this.sendQueue = this.sendQueue.filter(queued => queued !== item);
        onTimeout?.();
        this.disconnectIfIdle();
      }, SEND_TIMEOUT_MS);
      return;
    }
    this.doPublish(roomId, content, type);
  }

  // A message sent just before leaving the room still needs the connection.
  private disconnectIfIdle(): void {
    if (this.subs.size === 0 && this.sendQueue.length === 0) this.disconnect();
  }

  disconnect(): void {
    console.log('[WS] disconnect');
    this.subs.forEach(sub => sub.stompSub?.unsubscribe());
    this.subs.clear();
    // reconnectDelay 무력화 후 종료 (의도적 disconnect는 재연결 안 함)
    if (this.client) {
      this.client.reconnectDelay = 0;
      this.client.deactivate();
      this.client = null;
    }
    this.sendQueue = [];
  }

  private async refreshAndReconnect(): Promise<void> {
    try {
      const client = this.client;
      if (!client) return;
      await renewAccessToken(this.connectToken);
      if (client !== this.client) return;
      client.deactivate();
      this.client = null;
      this.ensureConnected();
    } catch (e) {
      console.error('[WS] 토큰 재발급 실패:', e);
    }
  }
}

export const chatSocket = new ChatSocketManager();
