import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { answerPriceChange, completeMove, quoteErrorText, reportIssue } from '../api/quoteApi';
import { ActionSheet } from '../components/common/AccountUI';
import { BelongingsCard, Card, CardScreen, Notice, PhotoStrip, TextButton } from '../components/common/Cards';
import { brand, PrimaryButton } from '../components/common/MobileUI';
import { PageLoading, PageState } from '../components/common/PageState';
import { Toast } from '../components/common/Toast';
import { font } from '../components/common/typography';
import { cancelOpenRequest } from '../components/EstimatePage/cancelOpenRequest';
import { IssueSheet } from '../components/EstimatePage/IssueSheet';
import { CompanyCard, OfferCard, PaymentCard, SummaryCard } from '../components/EstimatePage/MoveCards';
import {
  canRequestAgain, canResume, chosenQuote, detailNote, type Move, paymentState, reservedNotice, summaryOf, UNSET,
} from '../components/EstimatePage/moves';
import { PriceReceipt } from '../components/EstimatePage/PriceReceipt';
import { useMove } from '../components/EstimatePage/useMove';
import { useResume } from '../components/EstimatePage/useResume';
import { useHomeLoad } from '../components/Home/useHomeLoad';
import { PackingPreview } from '../components/ResultPage/PackingPreview';
import { dateKey } from '../components/UserSelectPage/moveDetails';
import { useEstimate } from '../context/EstimateContext';
import type { RootStackParamList } from '../types/navigation';
import type { Quote, QuoteRequest } from '../types/quote';
import { belongingsOf } from '../utils/moveText';

type Props = NativeStackScreenProps<RootStackParamList, 'EstimateDetail'>;
type Confirmation = { kind: 'complete' | 'cancel' } | { kind: 'issue' } | { kind: 'price'; previous: number; proposed: number };
type Action = { kind: 'complete' | 'cancel' } | { kind: 'issue'; detail: string } | { kind: 'price'; proposed: number; accepted: boolean };

const failureTexts: Record<Action['kind'], string> = {
  complete: '이사를 완료하지 못했어요. 연결을 확인하고 다시 시도해 주세요.',
  cancel: '견적 요청을 취소하지 못했어요. 연결을 확인하고 다시 시도해 주세요.',
  issue: '문제를 알리지 못했어요. 연결을 확인하고 다시 시도해 주세요.',
  price: '금액 변경 요청에 답하지 못했어요. 최신 금액을 확인해 주세요.',
};

function send(id: number, action: Action): Promise<QuoteRequest> {
  switch (action.kind) {
    case 'complete': return completeMove(id);
    case 'cancel': return cancelOpenRequest(id);
    case 'issue': return reportIssue(id, action.detail);
    case 'price': return answerPriceChange(id, action.proposed, action.accepted);
  }
}

function Offers({ request, onChat }: { request: QuoteRequest; onChat: (quote: Quote) => void }) {
  const { acceptingQuotes } = request;
  const quotes = [...request.quotes].sort((a, b) => Number(!!a.dayBooked) - Number(!!b.dayBooked));
  return (
    <>
      <Text style={font(20, 28, 'SemiBold')}>도착한 견적 {quotes.filter(quote => !quote.dayBooked).length}</Text>
      {quotes.map(quote => <OfferCard key={quote.quoteId} quote={quote} onChat={() => onChat(quote)} />)}
      {!quotes.length && (
        <Card>
          <Text style={font(15, 22, 'Regular', '#666')}>
            {acceptingQuotes ? '아직 도착한 견적이 없어요\n견적이 도착하면 알림으로 알려드려요' : '접수가 끝날 때까지 도착한 견적이 없어요'}
          </Text>
        </Card>
      )}
    </>
  );
}

function MoveContents({ move, onChat, reload }: { move: Move; onChat: (quote: Quote) => void; reload: () => unknown }) {
  const { requestData, submitted } = useEstimate();
  const { estimate, request } = move;
  const draft = !request && requestData?.estimateId === estimate.estimateId ? requestData : null;
  const { plan, calculating } = useHomeLoad(draft, submitted, move);
  const summary = summaryOf(move, requestData);
  const quote = chosenQuote(request);
  const belongings = belongingsOf(estimate);
  const reserved = request?.status === 'RESERVED';
  return (
    <>
      <SummaryCard move={move} summary={summary} note={detailNote(move, requestData)} />
      {request?.status === 'CANCELED' && !!request.cancelReason && <Notice>{`취소 이유: ${request.cancelReason}`}</Notice>}
      {request?.status === 'OPEN' && <Offers request={request} onChat={onChat} />}
      {request && quote && (
        <>
          <CompanyCard quote={quote} reserved={reserved} onChat={() => onChat(quote)} />
          <PaymentCard request={request} quote={quote} />
        </>
      )}
      {estimate.images.length > 0 && (
        <Card title="올린 사진"><PhotoStrip urls={estimate.images.map(image => image.imageUrl)} onExpired={reload} /></Card>
      )}
      {calculating ? (
        <Card title="예상 적재 모습"><ActivityIndicator color={brand} accessibilityLabel="적재 모습을 그리는 중" /></Card>
      ) : !!plan?.packing.trucks.length && (
        <View style={{ backgroundColor: '#FFF', borderRadius: 20 }}><PackingPreview plan={plan} /></View>
      )}
      {(belongings.length > 0 || !!summary.vehicles) && (
        <BelongingsCard vehicles={summary.vehicles || UNSET} items={belongings} />
      )}
      {reserved && (
        <Notice>{reservedNotice(request, dateKey(new Date()))}</Notice>
      )}
    </>
  );
}

export default function EstimateDetailPage(props: Props) {
  const target = props.route.params;
  const key = 'quoteRequestId' in target ? 'quote:' + target.quoteRequestId : 'estimate:' + target.estimateId;
  return <EstimateDetail key={key} {...props} />;
}

function EstimateDetail({ navigation, route }: Props) {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const { move, loading, failed, reload, update, dismissFailure } = useMove(route.params);
  const resume = useResume();
  const [dialog, setDialog] = useState<Confirmation>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const request = move?.request;

  const submit = async (action: Action) => {
    if (!request || pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const next = await send(request.quoteRequestId, action);
      if (!mounted.current) return;
      update(next);
      setError('');
      setDialog(undefined);
      if ((action.kind === 'complete' || action.kind === 'cancel') && navigation.isFocused()) navigation.popTo('MyEstimate');
    } catch (failure) {
      if (!mounted.current) return;
      setError(quoteErrorText(failure, failureTexts[action.kind]));
      // 문제 내용을 다시 쓰지 않도록 창을 닫지 않고 그 안에서 알린다.
      if (action.kind !== 'issue') setDialog(undefined);
      reload();
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  const reservedFooter = (reserved: QuoteRequest) => {
    const { quoteRequestId } = reserved;
    const quote = chosenQuote(reserved);
    const payment = paymentState(reserved);
    const beforeMove = reserved.movingDate > dateKey(new Date());
    const proposed = quote?.proposedPrice;
    const confirmMove = () => setDialog({ kind: 'complete' });
    const mainAction = () => {
      if (payment === 'confirming') return <PrimaryButton label="결제 상태 다시 확인" onPress={reload} disabled={loading} />;
      if (quote && proposed != null) {
        return <PrimaryButton label="금액 변경 요청 확인" disabled={loading}
          onPress={() => setDialog({ kind: 'price', previous: quote.price, proposed })} />;
      }
      if (payment === 'paid') return <PrimaryButton label="이사 완료" disabled={beforeMove || loading} onPress={confirmMove} />;
      return quote && <PrimaryButton label="결제하기" onPress={() => navigation.navigate('Payment', { quoteRequestId, quoteId: quote.quoteId })} />;
    };
    return (
      <>
        {mainAction()}
        {/* 앱 결제 사용 여부는 견적 응답에 없다. 전액 미결제 예약은 서버가 완료 가능 여부를 판단한다. */}
        {!beforeMove && proposed == null && payment === 'unpaid' && reserved.payment?.paidAmount === 0 && (
          <TextButton label="이사 완료" disabled={loading} onPress={confirmMove} />
        )}
        {!beforeMove && !reserved.issueReportedAt && (
          <TextButton label="문제가 있어요" disabled={loading} onPress={() => { setError(''); setDialog({ kind: 'issue' }); }} />
        )}
        {beforeMove && (
          <TextButton
            label={reserved.payment?.paidAmount ? '결제 취소하기' : '예약 취소하기'}
            onPress={() => navigation.navigate('PaymentCancel', { quoteRequestId })}
          />
        )}
      </>
    );
  };

  const footer = () => {
    if (!move) return null;
    if (request?.status === 'OPEN') {
      return <TextButton label="견적 요청 취소하기" disabled={loading} onPress={() => setDialog({ kind: 'cancel' })} />;
    }
    if (request?.status === 'RESERVED') return reservedFooter(request);
    // 요청 번호로 연 화면은 지난 요청일 수 있어, 가장 최근 요청을 보여 주는 견적서 화면에서만 다시 요청한다.
    if (canResume(move) || ('estimateId' in route.params && canRequestAgain(move))) {
      return <PrimaryButton label="이어서 작성하기" onPress={() => resume(move.estimate)} />;
    }
    if (canRequestAgain(move)) {
      return <PrimaryButton label="다시 요청하기" onPress={() => navigation.navigate('EstimateDetail', { estimateId: move.estimate.estimateId })} />;
    }
    if (request || move.estimate.aiStatus !== 'FAILED') return null;
    return <PrimaryButton label="다시 신청하기" onPress={() => navigation.navigate('Upload')} />;
  };

  const notice = error || (move && failed ? '최신 상태를 불러오지 못했어요' : '');
  return (
    <View style={{ flex: 1 }}>
      <CardScreen title="견적 상세" onBack={() => navigation.goBack()} footer={footer()}>
        {move ? (
          <MoveContents move={move} reload={reload} onChat={({ partnerId, companyName }) =>
            navigation.navigate('ChatRoom', {
              targetId: partnerId, targetName: companyName, quoteRequestId: move.request?.quoteRequestId,
            })} />
        ) : failed ? (
          <PageState
            title="견적을 불러오지 못했어요" description={'일시적인 문제가 발생했어요. 잠시 후\n다시 시도해 주세요.'}
            action="다시 시도" onAction={reload}
          />
        ) : <PageLoading />}
      </CardScreen>
      {dialog?.kind === 'complete' && (
        <ActionSheet
          title="이사를 완료할까요?"
          description={request && paymentState(request) === 'paid'
            ? '완료하면 결제 금액이 업체에 전달돼요\n짐이 모두 도착했는지 확인해 주세요'
            : '짐이 모두 도착했는지 확인해 주세요\n앱 결제가 필요한 예약은 결제 후 완료할 수 있어요'}
          confirm="이사 완료" cancel="조금 더 확인하기" busy={busy}
          onClose={() => setDialog(undefined)} onConfirm={() => submit(dialog)}
        />
      )}
      {/* 서버는 예약도 같은 주소로 취소하므로, 그사이 예약됐으면 창을 닫는다. */}
      {dialog?.kind === 'cancel' && request?.status === 'OPEN' && (
        <ActionSheet
          destructive title="견적 요청을 취소할까요?"
          description={'사진 속 이삿짐과 주소로\n다시 요청할 수 있어요\n직접 추가한 박스와 희망 시간은\n다시 입력해 주세요'}
          confirm="요청 취소하기" cancel="닫기" busy={busy}
          onClose={() => setDialog(undefined)} onConfirm={() => submit(dialog)}
        />
      )}
      {dialog?.kind === 'issue' && request?.status === 'RESERVED' && !request.issueReportedAt && (
        <IssueSheet busy={busy} error={error} onClose={() => setDialog(undefined)} onConfirm={detail => submit({ kind: 'issue', detail })} />
      )}
      {dialog?.kind === 'price' && (
        <ActionSheet title="이사 금액을 변경할까요?" confirm="동의하기" cancel="거절하기" busy={busy}
          onClose={() => setDialog(undefined)}
          onCancel={() => submit({ ...dialog, accepted: false })}
          onConfirm={() => submit({ ...dialog, accepted: true })}
        >
          <PriceReceipt previous={dialog.previous} proposed={dialog.proposed} />
        </ActionSheet>
      )}
      {!!notice && <Toast message={notice} onClose={() => { setError(''); dismissFailure(); }} />}
    </View>
  );
}
