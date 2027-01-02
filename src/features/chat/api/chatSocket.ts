import 'text-encoding';
import { Client, IMessage, StompSubscription } from '@stomp/stompjs';
import { expiresWithin, getAccessToken, subscribeUserChange } from '../../../shared/session/tokenStorage';
import { renewAccessToken } from '../../../shared/session/renewAccessToken';
import { BACKEND_DOMAIN } from '../../../shared/config/Server';

const WS_URL = BACKEND_DOMAIN.replace(/^https/, 'wss').replace(/^http/, 'ws') + '/ws/chat';

const SEND_TIMEOUT_MS = 8000;
// 보낸 메시지가 서버에 닿기 전에 토큰이 만료될 수 있다.
const EXPIRY_MARGIN_MS = 5000;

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
    subscribeUserChange(() => this.disconnect());
  }

  private buildClient(): Client {
    return new Client({
      webSocketFactory: () => {
        const WS = WebSocket as any;
        return new WS(WS_URL, [], { headers: { 'User-Agent': 'IsajjimApp/1.0' } });
      },
      beforeConnect: (client) => {
        this.connectToken = getAccessToken();
        client.connectHeaders = { Authorization: `Bearer ${this.connectToken}` };
      },
      reconnectDelay: 3000,
      forceBinaryWSFrames: true,
      appendMissingNULLonIncoming: true,
      debug: () => {},
      onConnect: () => {
        console.log('[WS] CONNECTED ✓');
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
    // 토큰이 만료되거나 재발급돼도 연결은 열려 있지만, 서버는 그 연결로 보낸 메시지를 버린다.
    const expired = this.connected
      && (this.connectToken !== getAccessToken() || expiresWithin(this.connectToken, EXPIRY_MARGIN_MS));
    if (!this.connected || expired) {
      console.warn(expired ? '[WS] 토큰 만료 → 큐 추가' : '[WS] 미연결 → 큐 추가');
      const item = { roomId, content, type };
      this.sendQueue.push(item);
      if (expired) void this.refreshAndReconnect();
      else this.ensureConnected();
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

  private disconnectIfIdle(): void {
    if (this.subs.size === 0 && this.sendQueue.length === 0) this.disconnect();
  }

  disconnect(): void {
    console.log('[WS] disconnect');
    this.subs.forEach(sub => sub.stompSub?.unsubscribe());
    this.subs.clear();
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
