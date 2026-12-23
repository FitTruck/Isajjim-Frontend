import { describe, expect, it } from '@jest/globals';
import type { ChatMessage } from '../../../types/chat';
import { addMessage, addOlderPage, EMPTY_HISTORY, syncLatestPage } from '../messageHistory';

const message = (messageId: number): ChatMessage => ({
  messageId, roomId: 1, senderId: 1, content: String(messageId), type: 'TEXT', createdAt: '2026-01-01T00:00:00',
});
// 서버는 최신 메시지부터 준다.
const page = (newest: number, oldest: number, hasNext = false, number = 0) => ({
  messages: Array.from({ length: newest - oldest + 1 }, (_, i) => message(newest - i)), hasNext, page: number, size: 30,
});
const ids = (history: { messages: ChatMessage[] }) => history.messages.map(m => m.messageId);

describe('채팅 메시지 기록', () => {
  it('처음 조회한 메시지를 오래된 순으로 보여준다', () => {
    const history = syncLatestPage(EMPTY_HISTORY, page(3, 1, true));
    expect(ids(history)).toEqual([1, 2, 3]);
    expect(history.nextPage).toBe(1);
  });

  it('조회 응답보다 먼저 도착한 메시지를 지우지 않는다', () => {
    const live = addMessage(EMPTY_HISTORY, message(4));
    expect(ids(syncLatestPage(live, page(3, 1)))).toEqual([1, 2, 3, 4]);
  });

  it('연결이 끊긴 동안 온 메시지를 제자리에 채운다', () => {
    const before = syncLatestPage(EMPTY_HISTORY, page(3, 1));
    const reconnected = addMessage(before, message(6));
    expect(ids(syncLatestPage(reconnected, page(6, 2)))).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('놓친 메시지가 한 페이지를 넘으면 중간을 비워 두지 않고 최신 페이지부터 다시 쌓는다', () => {
    const before = addOlderPage(syncLatestPage(EMPTY_HISTORY, page(60, 31, true)), page(30, 1, false, 1));
    const reconnected = addMessage(before, message(131));
    const history = syncLatestPage(reconnected, page(130, 101, true));
    expect(ids(history)).toEqual(Array.from({ length: 31 }, (_, i) => 101 + i));
    expect(history.nextPage).toBe(1);
  });

  it('재연결 조회에 실패한 뒤 새 메시지가 와도 빈 구간을 알아챈다', () => {
    const before = syncLatestPage(EMPTY_HISTORY, page(3, 1));
    const live = addMessage(before, message(50));
    expect(ids(syncLatestPage(live, page(50, 21, true)))[0]).toBe(21);
  });

  it('다시 조회해도 불러온 이전 메시지와 다음 페이지를 유지한다', () => {
    const before = addOlderPage(syncLatestPage(EMPTY_HISTORY, page(60, 31, true)), page(30, 11, true, 1));
    const history = syncLatestPage(before, page(61, 32, true));
    expect(ids(history)).toEqual(Array.from({ length: 51 }, (_, i) => 11 + i));
    expect(history.nextPage).toBe(2);
  });

  it('늦게 도착한 이전 조회 응답이 최신 메시지를 되돌리지 않는다', () => {
    const latest = syncLatestPage(EMPTY_HISTORY, page(5, 1));
    expect(ids(syncLatestPage(latest, page(3, 1)))).toEqual([1, 2, 3, 4, 5]);
  });

  it('이미 있는 메시지는 목록을 바꾸지 않는다', () => {
    const history = syncLatestPage(EMPTY_HISTORY, page(3, 1));
    expect(addMessage(history, message(3)).messages).toBe(history.messages);
    expect(syncLatestPage(history, page(3, 1)).messages).toBe(history.messages);
  });

  it('목록을 다시 쌓기 전에 요청한 이전 페이지는 버린다', () => {
    const history = syncLatestPage(EMPTY_HISTORY, page(130, 101, true));
    expect(addOlderPage(history, page(30, 1, false, 3))).toBe(history);
  });

  it('이전 페이지가 겹치면 겹친 메시지는 한 번만 넣는다', () => {
    const history = addOlderPage(syncLatestPage(EMPTY_HISTORY, page(60, 31, true)), page(32, 3, false, 1));
    expect(ids(history)).toEqual(Array.from({ length: 58 }, (_, i) => 3 + i));
    expect(history.nextPage).toBeUndefined();
  });

  it('메시지가 없는 방을 연다', () => {
    const history = syncLatestPage(EMPTY_HISTORY, { messages: [], hasNext: false, page: 0, size: 30 });
    expect(history).toEqual(EMPTY_HISTORY);
  });
});
