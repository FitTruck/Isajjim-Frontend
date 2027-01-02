import React, { useRef, useState } from 'react';
import { Text } from 'react-native';
import api from '../../../shared/api/axiosInstance';
import { getMessages, MESSAGE_PAGE_SIZE } from '../../chat/api/chatApi';
import { getMyUserId } from '../../../shared/session/tokenStorage';
import type { Quote } from '../../../domain/quote/quote';
import { ActionSheet } from '../../../shared/ui/AccountUI';
import { Card, GrayButton } from '../../../widgets/app-shell/Cards';
import { font } from '../../../shared/theme/typography';
import { recentConversation } from '../lib/agreement';

type State = 'ready' | 'confirm' | 'loading' | 'error' | 'empty' | 'tooLong' | 'done';

export function AgreementCard({ roomId, quote, since }: { roomId: number; quote: Quote; since: string }) {
  const [state, setState] = useState<State>('ready');
  const [summary, setSummary] = useState('');
  const pending = useRef(false);

  async function summarize() {
    const userId = getMyUserId();
    if (pending.current) return;
    if (!userId) return setState('error');
    pending.current = true;
    setState('loading');
    try {
      const { messages } = await getMessages(roomId);
      const conversation = recentConversation(messages, roomId, quote.partnerId, userId, since);
      if (!conversation) return setState('empty');
      if (conversation.length > 40960) return setState('tooLong');
      if (userId !== getMyUserId()) return setState('error');
      const { data } = await api.post('/api/v1/estimates/chat-summary', conversation, {
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      });
      const result = data.data?.summary?.trim();
      if (!result || userId !== getMyUserId()) return setState('error');
      setSummary(result.replace(/^\s*\*\s+/gm, ''));
      setState('done');
    } catch {
      setState('error');
    } finally {
      pending.current = false;
    }
  }

  const body = font(15, 22, 'Regular', '#666');
  return (
    <Card title="대화에서 정한 내용">
      {state === 'done' ? (
        <>
          <Text style={body}>{summary}</Text>
          <Text style={font(13, 18, 'Regular', '#666')}>AI 요약이에요. 중요한 내용은 원문과 대조해 주세요.</Text>
        </>
      ) : (
        <>
          {!!quote.message && <Text style={body}>업체가 남긴 말{'\n'}{quote.message}</Text>}
          {state === 'empty' && <Text style={body}>견적 요청 후 나눈 대화가 없어요</Text>}
          {state === 'tooLong' && <Text style={body}>대화가 길어 요약할 수 없어요. 채팅방에서 확인해 주세요.</Text>}
          {state === 'error' && <Text style={body}>대화를 요약하지 못했어요. 잠시 후 다시 시도해 주세요.</Text>}
          {state !== 'empty' && state !== 'tooLong' && (
            <GrayButton label={state === 'loading' ? '대화를 요약하고 있어요' : 'AI로 대화 요약하기'}
              disabled={state === 'loading'} onPress={() => setState('confirm')} />
          )}
        </>
      )}
      {state === 'confirm' && (
        <ActionSheet title="대화를 요약할까요?" confirm="요약하기"
          description={`최근 메시지 ${MESSAGE_PAGE_SIZE}개 중 이 견적을 요청한 뒤 주고받은 글을 AI에 보내요. 사진은 보내지 않아요.`}
          onClose={() => setState('ready')} onConfirm={summarize} />
      )}
    </Card>
  );
}
