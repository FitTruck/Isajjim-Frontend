import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { getMyUserId } from '../../../shared/session/tokenStorage';
import { NotificationBell } from '../../notification/components/NotificationBell';
import { brand } from '../../../widgets/app-shell/MobileUI';
import { PageLoading, PageState } from '../../../shared/ui/PageState';
import { font } from '../../../shared/theme/typography';
import { loadMoves } from '../api/moveApi';
import { SummaryCard } from '../components/MoveCards';
import { canResume, listNote, type Move, summaryOf } from '../lib/moves';
import { useResume } from '../hooks/useResume';
import { useEstimate } from '../model/EstimateContext';
import { useLoad } from '../../../shared/hooks/useLoad';
import type { RootStackParamList } from '../../../shared/navigation/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'MyEstimate'>;

async function loadMyMoves() {
  const userId = getMyUserId();
  return { userId, moves: await loadMoves() };
}

function useMoves() {
  const { data, loading, failed, reload, start } = useLoad(loadMyMoves);
  const [pulled, setPulled] = useState(false);
  useFocusEffect(useCallback(() => {
    setPulled(false);
    return start();
  }, [start]));

  // 계정이 바뀌면 이전 계정의 목록을 보여 주지 않는다.
  const moves = data?.userId === getMyUserId() ? data?.moves : undefined;
  const load = (pull: boolean) => {
    setPulled(pull);
    void reload();
  };
  return {
    moves,
    // 화면에 들어오며 다시 읽다 실패하면 가진 목록을 그대로 보여 준다.
    failed: failed && (pulled || !moves),
    refreshing: loading && pulled,
    refresh: () => load(true),
    retry: () => load(!!moves),
  };
}

export default function MyEstimate({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { requestData } = useEstimate();
  const { moves, failed, refreshing, refresh, retry } = useMoves();
  const resume = useResume();

  const open = (move: Move) => {
    if (canResume(move)) resume(move.estimate);
    else navigation.navigate('EstimateDetail', { estimateId: move.estimate.estimateId });
  };

  const placeholder = failed ? (
    <PageState
      title="내역을 불러오지 못했어요" description={'일시적인 문제가 발생했어요. 잠시 후\n다시 시도해 주세요.'}
      action="다시 시도" onAction={retry}
    />
  ) : !moves ? <PageLoading /> : (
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
          data={failed ? [] : moves} extraData={requestData}
          keyExtractor={({ estimate }) => String(estimate.estimateId)}
          contentContainerStyle={[styles.list, { paddingBottom: 100 + insets.bottom }]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={brand} />}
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
