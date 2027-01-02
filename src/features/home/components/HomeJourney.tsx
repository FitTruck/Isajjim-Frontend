import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { isAxiosError } from 'axios';
import { getMovingRoute, type MovingRoute } from '../api/movingRoute';
import { district } from '../../../domain/moving/moveText';
import { font } from '../../../shared/theme/typography';
import { useAppActive } from '../../../shared/hooks/useAppActive';
import { useReduceMotion } from '../../../shared/hooks/useReduceMotion';
import HomePacking from './HomePacking';
import type { HomeLoad } from '../../inventory/hooks/useHomeLoad';
import JourneyMap from './JourneyMap';

type Props = { origin: string; destination: string; load: HomeLoad };
type JourneyState =
  | { mode: 'idle' | 'loading' }
  | { mode: 'failed'; message: string }
  | { mode: 'packing' | 'playing' | 'paused' | 'finished'; route: MovingRoute; replay: number };

const labels = {
  idle: '경로 미리보기',
  loading: '경로 찾는 중',
  failed: '다시 시도',
  packing: '경로 미리보기',
  playing: '일시정지',
  paused: '재생',
  finished: '다시 보기',
};

function summary({ distance, duration }: MovingRoute) {
  const length = distance < 1000 ? Math.round(distance) + 'm' : (distance / 1000).toFixed(1) + 'km';
  const minutes = Math.max(1, Math.round(duration / 60));
  const hours = Math.floor(minutes / 60);
  const time = [hours && hours + '시간', minutes % 60 && (minutes % 60) + '분'].filter(Boolean).join(' ');
  return length + ' · 약 ' + time;
}

function failure(error: unknown) {
  const status = isAxiosError(error) && error.response?.status;
  if (status === 404) return '두 주소를 잇는 자동차 경로를 찾지 못했어요.';
  if (status === 429) return '경로 요청이 많아요. 잠시 후 다시 시도해 주세요.';
  return '경로를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';
}

export default function HomeJourney(props: Props) {
  return <Journey key={JSON.stringify([props.origin, props.destination])} {...props} />;
}

function Journey({ origin, destination, load }: Props) {
  const [state, setState] = useState<JourneyState>({ mode: 'idle' });
  const request = useRef<AbortController | null>(null);
  const focused = useIsFocused();
  const active = useAppActive();
  const reduced = useReduceMotion();
  const reduceOnArrival = useRef(reduced);
  const ready = 'route' in state;
  const map = ready && state.mode !== 'packing';
  const finish = useCallback(() => {
    setState(s => (s.mode === 'playing' ? { ...s, mode: 'finished' } : s));
  }, []);

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    reduceOnArrival.current = reduced;
    if (reduced) setState(s => (s.mode === 'playing' ? { ...s, mode: 'paused' } : s));
  }, [reduced]);

  async function press() {
    if (ready) {
      const pause = state.mode === 'playing' || (state.mode === 'packing' && reduced);
      setState({
        ...state,
        mode: pause ? 'paused' : 'playing',
        replay: state.replay + Number(state.mode === 'finished'),
      });
      return;
    }
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setState({ mode: 'loading' });
    try {
      const route = await getMovingRoute(origin, destination, controller.signal);
      if (!controller.signal.aborted)
        setState({ mode: reduceOnArrival.current ? 'paused' : 'playing', route, replay: 0 });
    } catch (error) {
      if (!controller.signal.aborted) setState({ mode: 'failed', message: failure(error) });
    } finally {
      request.current = null;
    }
  }

  const label = labels[state.mode];
  return (
    <>
      {map ? (
        <View style={styles.frame}>
          <JourneyMap
            replay={state.replay}
            points={state.route.points}
            playing={state.mode === 'playing' && active && focused}
            onFinish={finish}
          />
        </View>
      ) : (
        <HomePacking {...load} />
      )}
      <View style={styles.row}>
        <View style={styles.detail}>
          <View style={styles.locations}>
            <Text numberOfLines={1} style={styles.title}>
              {district(origin)}
            </Text>
            <Text style={styles.arrow}>→</Text>
            <Text numberOfLines={1} style={styles.title}>
              {district(destination)}
            </Text>
          </View>
          {ready && (
            <Text accessibilityLiveRegion="polite" style={styles.summary}>
              {summary(state.route)}
            </Text>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          disabled={state.mode === 'loading'}
          onPress={press}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <Text style={styles.buttonText}>{label}</Text>
        </Pressable>
      </View>
      {state.mode === 'failed' && (
        <Text accessibilityRole="alert" style={styles.note}>
          {state.message}
        </Text>
      )}
      {ready && (
        <View style={styles.source}>
          <Text style={styles.sourceText}>카카오모빌리티 · 조회 당시 자동차 추천 경로</Text>
          {map && (
            <Pressable
              accessibilityRole="button"
              style={styles.back}
              onPress={() => setState({ ...state, mode: 'packing' })}
            >
              <Text style={styles.backText}>{load.plan?.packing.trucks.length ? '적재 모습' : '지도 닫기'}</Text>
            </Pressable>
          )}
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', aspectRatio: 4 / 3, overflow: 'hidden' },
  source: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 8 },
  sourceText: { ...font(13, 18, 'Regular', '#666'), flex: 1 },
  back: {
    borderRadius: 16,
    paddingHorizontal: 12,
    minHeight: 44,
    justifyContent: 'center',
    backgroundColor: '#f2f3f4',
  },
  backText: font(14, 20, 'SemiBold'),
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, paddingHorizontal: 16, paddingTop: 16 },
  detail: { flexGrow: 1, flexBasis: 146, gap: 4 },
  locations: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  title: { ...font(20, 28, 'SemiBold'), flexShrink: 1 },
  arrow: font(18, 24),
  summary: font(15, 20, 'Medium', '#444'),
  note: { ...font(13, 18, 'Regular', '#666'), paddingHorizontal: 16, marginTop: 8 },
  button: {
    backgroundColor: '#ff794c',
    minHeight: 44,
    borderRadius: 16,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  pressed: { opacity: 0.75 },
  buttonText: font(15, 20, 'SemiBold', '#211611'),
});
