import React, { useCallback, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { getMyUserId } from '../auth/tokenStorage';
import { brand, NotificationBell } from '../components/common/MobileUI';
import { PageLoading, PageState } from '../components/common/PageState';
import { font } from '../components/common/typography';
import { loadMoves } from '../components/EstimatePage/moveApi';
import { SummaryCard } from '../components/EstimatePage/MoveCards';
import { canResume, listNote, type Move, summaryOf } from '../components/EstimatePage/moves';
import { useResume } from '../components/EstimatePage/useResume';
import { useEstimate } from '../context/EstimateContext';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'MyEstimate'>;

function useMoves() {
  const [moves, setMoves] = useState<Move[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const loadedFor = useRef<number | null>(undefined);
  const turn = useRef(0);

  const load = useCallback(async (refresh = false) => {
    const id = ++turn.current;
    const user = getMyUserId();
    const keep = loadedFor.current === user;
    setRefreshing(refresh);
    if (!refresh && !keep) setState('loading');
    try {
      const next = await loadMoves();
      if (id !== turn.current) return;
      loadedFor.current = user;
      setMoves(next);
      setState('ready');
    } catch {
      if (id !== turn.current || (keep && !refresh)) return;
      loadedFor.current = undefined;
      setState('error');
    } finally {
      if (id === turn.current) setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    load();
    return () => {
      turn.current++;
      setRefreshing(false);
    };
  }, [load]));

  return { moves, state, refreshing, load };
}

export default function MyEstimate({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { requestData } = useEstimate();
  const { moves, state, refreshing, load } = useMoves();
  const resume = useResume();

  const open = (move: Move) => {
    if (canResume(move)) resume(move.estimate);
    else navigation.navigate('EstimateDetail', { estimateId: move.estimate.estimateId });
  };

  const placeholder = state === 'loading' ? <PageLoading /> : state === 'error' ? (
    <PageState
      title="내역을 불러오지 못했어요" description={'일시적인 문제가 발생했어요. 잠시 후\n다시 시도해 주세요.'}
      action="다시 시도" onAction={() => load()}
    />
  ) : (
    <PageState
      title="아직 견적이 없어요" description={'이삿짐을 촬영하면\n맞춤 이사 견적을 찾아드려요'}
      action="견적 신청하기" onAction={() => navigation.navigate('Upload')}
    />
  );

  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={font(24, 32, 'SemiBold')}>견적 내역</Text>
          <NotificationBell />
        </View>
        <FlatList
          data={state === 'ready' ? moves : []} extraData={requestData}
          keyExtractor={({ estimate }) => String(estimate.estimateId)}
          contentContainerStyle={[styles.list, { paddingBottom: 100 + insets.bottom }]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={brand} />}
          ListEmptyComponent={placeholder}
          renderItem={({ item }) => (
            <Pressable accessibilityRole="button" onPress={() => open(item)} style={({ pressed }) => pressed && styles.pressed}>
              <SummaryCard move={item} summary={summaryOf(item, requestData)} note={listNote(item, requestData)} showBelongings />
            </Pressable>
          )}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F6F6F6' },
  container: { flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center' },
  header: {
    height: 72, paddingHorizontal: 16, paddingBottom: 8,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  list: { flexGrow: 1, paddingHorizontal: 16, gap: 16 },
  pressed: { opacity: 0.6 },
});
