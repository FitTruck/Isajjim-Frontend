import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { RootStackParamList } from '../../types/navigation';
import { useAuth } from '../../context/AuthContext';
import { useEstimate } from '../../context/EstimateContext';
import { getMyUserId, setRedirectPath } from '../../auth/tokenStorage';
import { EstimateData, formatTruckType, getEstimates } from '../../api/estimateApi';
import { Brand } from '../common/Brand';
import BottomTabBar, { TabKey } from '../common/BottomTabBar';
import { openTab } from '../common/openTab';
import { brand, NotificationBell, PrimaryButton, useStartEstimate } from '../common/MobileUI';
import Discover from './Discover';

function district(address?: string | null) {
  const parts = address?.split(/\s+/);
  return parts?.find(word => /[동읍면리]$/.test(word)) || parts?.find(word => /[구군시]$/.test(word)) || address;
}

function dateText(date?: string | null) {
  if (!date) return '';
  const d = new Date(date.slice(0, 10) + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일`;
}

function EstimateCard({latest}: {latest?: EstimateData}) {
  const {requestData, setRequestData} = useEstimate();
  const {isAuthenticated} = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const start = useStartEstimate();
  const draft = isAuthenticated && requestData?.analysisResult ? requestData : null;
  if (!draft && !latest) {
    return (
      <View style={styles.card}>
        <Image source={require('../../../assets/figma/b8a778b80728c1ba.gif')} style={styles.illustration} contentFit="cover" />
        <View style={styles.intro}>
          <Text style={styles.title}>이삿짐을 촬영하고{'\n'}맞춤 이사 견적을 확인하세요</Text>
          <Text style={styles.body}>AI가 사진 속 가구와 가전을 분석해 내게 맞는{'\n'}이사 견적을 찾아드려요</Text>
        </View>
        <View style={styles.action}>
          <PrimaryButton label="견적 알아보기" onPress={start} height={48} radius={16}
            icon={<Image source={require('../../../assets/figma/9f8b83c59a042687.svg')} tintColor="#fff" style={styles.icon} />} />
        </View>
      </View>
    );
  }

  const submitted = !!latest?.items?.some(item => item.category === 'TRUCK');
  const resume = () => {
    if (!draft && latest) {
      if (submitted || !latest.images?.length) {
        openTab(navigation, 'estimate');
        return;
      }
      // The list API already returns the full analysis and image URLs.
      setRequestData({
        estimateId: latest.estimateId, analysisResult: {data: latest},
        startLocation: latest.startLocation, endLocation: latest.endLocation,
        movingDate: latest.preferredMovingDate,
        images: latest.images.map(({imageUrl}) => ({localUri: imageUrl, firebaseUri: imageUrl})),
      });
    }
    navigation.navigate('Result');
  };

  const current = draft ?? latest;
  const from = district(current?.startLocation?.address);
  const to = district(current?.endLocation?.address);
  const schedule = [dateText(draft ? draft.movingDate : latest?.preferredMovingDate), ...(draft?.movingTimes ?? [])].filter(Boolean).join(' · ');
  const vehicles = draft
    ? draft.truckInfo && draft.truckInfo.type && `${draft.truckInfo.type} ${draft.truckInfo.quantity}대`
    : latest?.items?.filter(item => item.category === 'TRUCK')
      .map(item => `${formatTruckType(item.itemType)} ${item.quantity}대`).join(' · ');

  return (
    <View style={styles.card}>
      <Image source={require('../../../assets/figma/04803a395923aa12.gif')} style={styles.simulation} />
      <View style={styles.action}>
        {from && to ? (
          <View style={styles.route}>
            <Text numberOfLines={1} style={styles.title}>{from}</Text>
            <Image source={require('../../../assets/figma/7db6c5c88ad305af.svg')} style={styles.icon} />
            <Text numberOfLines={1} style={styles.title}>{to}</Text>
          </View>
        ) : <Text style={styles.title}>이삿짐 분석이 완료됐어요</Text>}
        {!!schedule && <Text style={styles.summary}>{schedule}</Text>}
        {!!vehicles && <Text style={styles.summary}>예상 운반 차량 {vehicles}</Text>}
        <View style={{marginTop: 8}}>
          <PrimaryButton label={!draft && (submitted || !latest?.images?.length) ? '견적 내역 보기' : '이사 견적 받기'}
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
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [latest, setLatest] = useState<EstimateData>();
  const [state, setState] = useState<'ready' | 'loading' | 'error'>('ready');
  const [attempt, setAttempt] = useState(0);
  const hasDraft = !!requestData?.analysisResult;
  const loadedFor = useRef<number | null>(undefined); // user whose estimate is on screen

  useFocusEffect(useCallback(() => {
    if (!isAuthenticated || hasDraft) {
      loadedFor.current = undefined;
      setLatest(undefined);
      setState('ready');
      return;
    }
    let active = true;
    const user = getMyUserId();
    // Coming back keeps the last answer on screen while the new one loads.
    const keep = loadedFor.current === user;
    if (!keep) setState('loading');
    getEstimates().then(data => {
      if (!active) return;
      const completed = data.filter(item => item.aiStatus === 'COMPLETED')
        .sort((a, b) => (b.createdDate ?? '').localeCompare(a.createdDate ?? '') || b.estimateId - a.estimateId);
      loadedFor.current = user;
      setLatest(completed[0]);
      setState('ready');
    }).catch(() => { if (active && !keep) setState('error'); });
    return () => { active = false; };
  }, [isAuthenticated, hasDraft, attempt]));

  const select = (tab: TabKey) => {
    if (!isAuthenticated && (tab === 'estimate' || tab === 'chat')) {
      setRedirectPath(tab === 'estimate' ? 'MyEstimate' : 'MyChat');
      navigation.navigate('Login');
    } else openTab(navigation, tab);
  };

  return (
    <View style={[styles.screen, {paddingLeft: left, paddingRight: right}]}>
      <View style={{width: contentWidth, flex: 1}}>
        {state === 'ready' ? (
          <ScrollView showsVerticalScrollIndicator={false}
            contentContainerStyle={{paddingTop: top + 72, paddingBottom: bottom + 100}}>
            <EstimateCard latest={isAuthenticated ? latest : undefined} />
            <Discover width={contentWidth} onBrowse={() => navigation.navigate('PartnerSearch')} />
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
        <BlurView tint="light" intensity={28} style={[styles.header, {paddingTop: top + 8}]}>
          <Brand />
          <NotificationBell />
        </BlurView>
        <BottomTabBar activeTab="home" onTabPress={select} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1, alignItems: 'center', backgroundColor: '#f6f6f6'},
  header: {position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 16, paddingBottom: 8, backgroundColor: '#f6f6f6df', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  card: {backgroundColor: '#fff', overflow: 'hidden', borderRadius: 20, marginHorizontal: 16, marginBottom: 16},
  illustration: {width: '100%', aspectRatio: 4/3, marginVertical: 8},
  simulation: {width: '100%', aspectRatio: 1, marginBottom: -70},
  icon: {width: 24, height: 24},
  intro: {paddingHorizontal: 16, gap: 8},
  title: {fontFamily: 'Pretendard-SemiBold', fontSize: 24, lineHeight: 32, letterSpacing: -0.24, flexShrink: 1},
  body: {fontFamily: 'Pretendard-Regular', fontSize: 15, lineHeight: 22, letterSpacing: -0.15, color: '#666'},
  action: {padding: 16, gap: 8},
  route: {flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 8},
  summary: {fontFamily: 'Pretendard-Regular', fontSize: 15, lineHeight: 20, letterSpacing: -0.15, color: '#666'},
  center: {flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16},
  error: {fontFamily: 'Pretendard-SemiBold', fontSize: 20, lineHeight: 28, letterSpacing: -0.2},
  message: {fontFamily: 'Pretendard-Regular', fontSize: 16, lineHeight: 24, color: '#666', textAlign: 'center'},
  retry: {borderRadius: 24, paddingHorizontal: 16, paddingVertical: 10, borderWidth: 0.5, borderColor: '#ddd', backgroundColor: '#fff', marginTop: 12},
  retryText: {fontFamily: 'Pretendard-SemiBold', fontSize: 17, lineHeight: 24},
});
