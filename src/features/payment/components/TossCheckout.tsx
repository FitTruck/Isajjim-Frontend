import React, { useMemo, useRef, useState } from 'react';
import { Linking, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { PaymentOrder } from '../../../domain/quote/quote';
import { ActionSheet } from '../../../shared/ui/AccountUI';
import { MobileHeader } from '../../../widgets/app-shell/MobileUI';
import {
  CHECKOUT_ORIGIN, checkoutHtml, type CheckoutResult, type PaymentMethod, readCheckoutMessage, readCheckoutUrl,
} from '../lib/checkout';

export interface TossCheckoutProps {
  quoteRequestId: number;
  quoteId: number;
  order: PaymentOrder;
  method: PaymentMethod;
  onResult: (result: CheckoutResult) => void;
  onClose: () => void;
}

export default function TossCheckout({ order, method, onResult, onClose }: TossCheckoutProps) {
  const [missing, setMissing] = useState<{ packageName?: string } | null>(null);
  const done = useRef(false);
  const source = useMemo(() => ({ html: checkoutHtml(order, method), baseUrl: CHECKOUT_ORIGIN }), [order, method]);

  const finish = (result: CheckoutResult) => {
    if (done.current) return;
    done.current = true;
    onResult(result);
  };

  const allow = (url: string) => {
    const move = readCheckoutUrl(url, order);
    if (move.type === 'load') return true;
    if (move.type === 'block') return false;
    if (move.type === 'app') Linking.openURL(move.url).catch(() => setMissing({ packageName: move.packageName }));
    else finish(move);
    return false;
  };

  const install = () => {
    setMissing(null);
    Linking.openURL(`market://details?id=${missing?.packageName}`).catch(() => setMissing({}));
  };

  return (
    <SafeAreaView style={styles.page}>
      <MobileHeader title="안전 결제" onBack={onClose} />
      <WebView
        source={source} style={styles.web}
        // 카드사 앱 주소까지 직접 판정하려고 모든 주소를 받는다.
        originWhitelist={['*']} onShouldStartLoadWithRequest={({ url }) => allow(url)}
        // 새 창을 허용하면 Android에서 카드사 화면이 보이지 않는 웹뷰에 열린다.
        setSupportMultipleWindows={false}
        onMessage={({ nativeEvent }) => {
          const result = readCheckoutMessage(nativeEvent.data);
          if (result) finish(result);
        }}
        onError={event => {
          // Android는 앱 주소를 막기 전에 먼저 열어 보다가 이 오류를 낼 수 있다. 결제는 계속된다.
          event.preventDefault();
          if (/UNKNOWN_URL_SCHEME/.test(event.nativeEvent.description)) return;
          finish({ type: 'failed', canceled: false, message: '결제창을 불러오지 못했어요' });
        }}
      />
      {missing && (
        <ActionSheet
          title="결제 앱을 열지 못했어요"
          description={'앱이 설치되어 있는지 확인해 주세요\n다른 결제 방법을 고를 수도 있어요'}
          confirm={missing.packageName ? '앱 설치하기' : '확인'} cancel="닫기"
          onClose={() => setMissing(null)} onConfirm={missing.packageName ? install : undefined}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#FFF' },
  web: { flex: 1 },
});
