import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { RootStackParamList } from '../../../shared/navigation/navigation';
import { useAuth } from '../../../shared/session/AuthContext';
import { useEstimate } from '../../estimate/model/EstimateContext';
import { getMyUserId } from '../../../shared/session/tokenStorage';
import { loadMoves } from '../../estimate/api/moveApi';
import { type Move, resumeData } from '../../estimate/lib/moves';
import { dayText, vehicleText } from '../../../domain/moving/moveText';
import { Brand } from '../../../shared/ui/Brand';
import HeaderBackdrop from '../../../shared/ui/HeaderBackdrop';
import { openTab } from '../../../widgets/app-shell/openTab';
import { NotificationBell } from '../../notification/components/NotificationBell';
import { brand, PrimaryButton, useStartEstimate } from '../../../widgets/app-shell/MobileUI';
import { timesText } from '../../../domain/moving/moveDetails';
import Discover from '../components/Discover';
import HomeJourney from '../components/HomeJourney';
import HomePacking from '../components/HomePacking';
import { useHomeLoad } from '../../inventory/hooks/useHomeLoad';

function EstimateCard({move}: {move?: Move}) {
  const latest = move?.estimate;
  const {requestData, setRequestData, submitted} = useEstimate();
  const {isAuthenticated} = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const start = useStartEstimate();
  const draft = isAuthenticated && requestData?.analysisResult ? requestData : null;
  const load = useHomeLoad(draft, submitted, move);
  if (!draft && !latest) {
    return (
      <View style={styles.card}>
        <Image source={require('../../../../assets/figma/b8a778b80728c1ba.webp')} style={styles.illustration} contentFit="cover" />
        <View style={styles.intro}>
          <Text style={styles.title}>이삿짐을 촬영하고{'\n'}맞춤 이사 견적을 확인하세요</Text>
          <Text style={styles.body}>AI가 사진 속 가구와 가전을 분석해 내게 맞는{'\n'}이사 견적을 찾아드려요</Text>
        </View>
        <View style={styles.action}>
          <PrimaryButton label="견적 알아보기" onPress={start} height={48} radius={16}
            icon={<Image source={require('../../../../assets/figma/9f8b83c59a042687.svg')} tintColor="#fff" style={styles.icon} />} />
        </View>
      </View>
    );
  }

  const writable = !!draft || (!move?.request && !!latest?.images?.length);
  const resume = () => {
    if (!draft && latest) {
      if (!writable) {
        openTab(navigation, 'estimate');
        return;
      }
      setRequestData(resumeData(latest, null));
    }
    navigation.navigate('Result');
  };

  const current = draft ?? latest;
  const origin = current?.startLocation?.address?.trim();
  const destination = current?.endLocation?.address?.trim();
  const date = draft ? draft.movingDate : move?.request?.movingDate ?? latest?.preferredMovingDate;
  const saved = submitted?.estimateId === latest?.estimateId && submitted?.movingDate === date ? submitted : null;
  const schedule = [dayText(date), timesText((draft ?? saved)?.movingTimes ?? [])].filter(Boolean).join(' · ');
  const vehicles = draft
    ? draft.truckInfo && draft.truckInfo.type && `${draft.truckInfo.type} ${draft.truckInfo.quantity}대`
    : vehicleText(latest?.items ?? []);

  return (
    <View style={styles.card}>
      {origin && destination ? (
        <HomeJourney origin={origin} destination={destination} load={load} />
      ) : <HomePacking {...load} />}
      <View style={styles.action}>
        {(!origin || !destination) && (
          <>
            <Text style={[styles.title, {marginBottom: 8}]}>이삿짐 분석이 완료됐어요</Text>
            {writable && <Text style={styles.summary}>주소를 입력하고 이사 견적을 받아 보세요</Text>}
          </>
        )}
        {!!schedule && <Text style={styles.summary}>{schedule}</Text>}
        {!!vehicles && <Text style={styles.summary}>예상 운반 차량 {vehicles}</Text>}
        <View style={{marginTop: 8}}>
          <PrimaryButton label={writable ? '이사 견적 받기' : '견적 내역 보기'}
            height={48} radius={16} onPress={resume} />
        </View>
      </View>
    </View>
  );
}

export default function MobileHome() {
  const {top, bottom, left, right} = useSafeAreaInsets();
  const {width} = useWindowDimensions();
  const contentWidth = Math.min(540, width - left - right);
  const {isAuthenticated} = useAuth();
  const {requestData} = useEstimate();
  const [latest, setLatest] = useState<Move>();
  const [state, setState] = useState<'ready' | 'loading' | 'error'>('ready');
  const [attempt, setAttempt] = useState(0);
  const hasDraft = !!requestData?.analysisResult;
  const loadedFor = useRef<number | null>(undefined);

  useFocusEffect(useCallback(() => {
    if (!isAuthenticated || hasDraft) {
      loadedFor.current = undefined;
      setLatest(undefined);
      setState('ready');
      return;
    }
    let active = true;
    const user = getMyUserId();
    const keep = loadedFor.current === user;
    if (!keep) setState('loading');
    loadMoves().then(moves => {
      if (!active) return;
      loadedFor.current = user;
      setLatest(moves.find(({estimate}) => estimate.aiStatus === 'COMPLETED'));
      setState('ready');
    }).catch(() => { if (active && !keep) setState('error'); });
    return () => { active = false; };
  }, [isAuthenticated, hasDraft, attempt]));

  return (
    <View style={[styles.screen, {paddingLeft: left, paddingRight: right}]}>
      <View style={{width: contentWidth, flex: 1}}>
        {state === 'ready' ? (
          <ScrollView showsVerticalScrollIndicator={false}
            contentContainerStyle={{paddingTop: top + 72, paddingBottom: bottom + 100}}>
            <EstimateCard move={isAuthenticated ? latest : undefined} />
            <Discover width={contentWidth} />
          </ScrollView>
        ) : (
          <View style={styles.center}>
            {state === 'loading' ? <ActivityIndicator color={brand} /> : (
              <>
                <Text style={styles.error}>홈을 불러오지 못했어요</Text>
                <Text style={styles.message}>일시적인 문제가 발생했어요. 잠시 후{'\n'}다시 시도해 주세요.</Text>
                <Pressable accessibilityRole="button" style={styles.retry} onPress={() => setAttempt(x => x + 1)}>
                  <Text style={styles.retryText}>다시 시도</Text>
                </Pressable>
              </>
            )}
          </View>
        )}
        {/* 배경색이 없는 View는 앱에서 지워져, 헤더의 빈 곳을 누르면 뒤쪽 목록이 눌린다. */}
        <View collapsable={false} style={[styles.header, {paddingTop: top + 8}]}>
          <HeaderBackdrop color="#f6f6f6" veil="df" />
          <Brand />
          <NotificationBell />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1, alignItems: 'center', backgroundColor: '#f6f6f6'},
  header: {position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 16, paddingBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  card: {backgroundColor: '#fff', overflow: 'hidden', borderRadius: 20, marginHorizontal: 16, marginBottom: 16},
  illustration: {width: '100%', aspectRatio: 4/3, marginVertical: 8},
  icon: {width: 24, height: 24},
  intro: {paddingHorizontal: 16, gap: 8},
  title: {fontFamily: 'Pretendard-SemiBold', fontSize: 24, lineHeight: 32, letterSpacing: -0.24, flexShrink: 1},
  body: {fontFamily: 'Pretendard-Regular', fontSize: 15, lineHeight: 22, letterSpacing: -0.15, color: '#666'},
  action: {padding: 16, gap: 8},
  summary: {fontFamily: 'Pretendard-Regular', fontSize: 15, lineHeight: 20, letterSpacing: -0.15, color: '#666'},
  center: {flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16},
  error: {fontFamily: 'Pretendard-SemiBold', fontSize: 20, lineHeight: 28, letterSpacing: -0.2},
  message: {fontFamily: 'Pretendard-Regular', fontSize: 16, lineHeight: 24, color: '#666', textAlign: 'center'},
  retry: {borderRadius: 24, paddingHorizontal: 16, paddingVertical: 10, borderWidth: 0.5, borderColor: '#ddd', backgroundColor: '#fff', marginTop: 12},
  retryText: {fontFamily: 'Pretendard-SemiBold', fontSize: 17, lineHeight: 24},
});
