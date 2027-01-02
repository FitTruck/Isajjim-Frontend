import React, { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { RequestData } from '../model/EstimateContext';
import { analysisUpdate } from '../lib/analysisUpdates';
import { type AnalysisProblem, watchAnalysis } from '../lib/estimatePhotos';
import type { IconName } from '../../../shared/ui/Icon';
import { MobileHeader, PrimaryButton } from '../../../widgets/app-shell/MobileUI';
import { PageState } from '../../../shared/ui/PageState';

function Meter({ progress, label }: { progress?: number; label?: string }) {
  const offset = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (progress !== undefined) return;
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(offset, { toValue: 1, duration: 1100, useNativeDriver: false }),
      Animated.timing(offset, { toValue: 0, duration: 1100, useNativeDriver: false }),
    ]));
    animation.start();
    return () => animation.stop();
  }, [offset, progress]);

  return (
    <View accessibilityRole="progressbar" accessibilityValue={progress === undefined ? { text: '이삿짐 분석 중' } : { min: 0, max: 100, now: progress }} style={styles.meter}>
      {progress === undefined ? (
        <Animated.View style={[styles.fill, { width: '42%', left: offset.interpolate({ inputRange: [0, 1], outputRange: ['0%', '58%'] }) }]} />
      ) : <View style={[styles.fill, { width: `${progress}%` }]} />}
      <Text style={styles.label}>{label ?? (progress === undefined ? '이삿짐 분석 중' : '사진 업로드 중')}</Text>
      {progress !== undefined && !label && (
        <>
          <Image source={require('../../../../assets/figma/b19911d3b96fe6f1.svg')} style={{ width: 2, height: 2 }} />
          <Text style={[styles.label, { fontFamily: 'Pretendard-Medium' }]}>{progress}%</Text>
        </>
      )}
    </View>
  );
}

export function UploadProgress({ completed, total }: { completed: number; total: number }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal transparent animationType="fade" statusBarTranslucent>
      <View style={[styles.overlay, { paddingBottom: Math.max(16, bottom) }]}>
        <BlurView intensity={50} tint="light" style={styles.sheet}>
          <View style={{ gap: 8 }}>
            <Text style={styles.title}>사진 업로드 중</Text>
            <Text style={[styles.body, { fontSize: 17, lineHeight: 24 }]}>
              {completed === total ? '분석을 준비하고 있어요' : `${total}장 중 ${completed}장을 업로드했어요`}
            </Text>
          </View>
          <Meter progress={Math.round(completed * 100 / total)} />
        </BlurView>
      </View>
    </Modal>
  );
}

interface Props {
  estimateId: number;
  expectedPhotos: number;
  /** 주소 입력 화면에 가려지면 그 화면이 대신 감시한다. */
  active: boolean;
  onBack: () => void;
  onClose: () => void;
  onEnterDetails: () => void;
  onComplete: (data: RequestData) => void;
}

const problems: Record<AnalysisProblem, { icon: IconName; description: string }> = {
  failed: { icon: 'image48', description: '사진 분석에 실패했어요\n고른 사진으로 다시 제출할 수 있어요' },
  incomplete: { icon: 'reset48', description: '일부 사진의 결과가 도착하지 않았어요\n보낸 사진은 그대로 있어요' },
  connection: { icon: 'reset48', description: '연결을 확인하고 다시 불러와 주세요\n보낸 사진은 그대로 있어요' },
};

export default function AnalysisProgress({
  estimateId, expectedPhotos, active, onBack, onClose, onComplete, onEnterDetails,
}: Props) {
  const [attempt, setAttempt] = useState(0);
  const [problem, setProblem] = useState<AnalysisProblem>();
  const [completed, setCompleted] = useState<number>();
  useEffect(() => {
    if (!active) return;
    setProblem(undefined);
    setCompleted(undefined);
    return watchAnalysis(
      estimateId, analysis => onComplete(analysisUpdate(analysis)), setProblem, expectedPhotos, setCompleted,
    );
  }, [active, estimateId, expectedPhotos, attempt, onComplete]);

  if (problem) {
    return (
      <>
        <MobileHeader step={2} title="분석 상태 확인" onBack={onBack} onClose={onClose} />
        <PageState title="분석 결과를 불러오지 못했어요" {...problems[problem]} />
        <View style={styles.footer}>
          {problem === 'failed'
            ? <PrimaryButton label="사진으로 돌아가기" onPress={onBack} />
            : <PrimaryButton label="다시 확인" onPress={() => setAttempt(n => n + 1)} />}
        </View>
      </>
    );
  }

  return (
    <>
      <MobileHeader step={2} title="분석 중" onBack={onBack} onClose={onClose} />
      <ScrollView contentContainerStyle={styles.wrapper}>
        <Image source={require('../../../../assets/figma/93a5196b04fb6d5d.webp')} style={styles.illustration} />
        <View style={{ gap: 8 }}>
          <Text style={styles.title}>AI가 이삿짐을 분석하고 있어요</Text>
          <Text style={styles.body}>{'분석이 완료될 때까지 기다리지 않아도 괜찮아요\n이사에 필요한 정보를 먼저 입력할 수 있어요'}</Text>
        </View>
        <View style={{ gap: 8 }}>
          {completed === undefined || expectedPhotos <= 0 ? <Meter /> : (
            <Meter
              progress={Math.round(completed * 100 / expectedPhotos)}
              label={completed === expectedPhotos ? '짐 목록 정리 중' : `사진 분석 중  ${completed} / ${expectedPhotos}장`}
            />
          )}
          <Pressable style={styles.details} onPress={onEnterDetails} accessibilityRole="button">
            <Text style={[styles.label, { color: '#666' }]}>분석 중 이사 정보 입력하기</Text>
          </Pressable>
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#0003', paddingHorizontal: 10, justifyContent: 'flex-end' },
  sheet: { overflow: 'hidden', width: '100%', alignSelf: 'center', maxWidth: 540, backgroundColor: '#ffffffcc', padding: 16, paddingTop: 32, borderRadius: 40, gap: 20 },
  wrapper: { flexGrow: 1, paddingTop: 16, paddingHorizontal: 16, paddingBottom: 8, gap: 20 },
  title: { fontSize: 24, fontFamily: 'Pretendard-SemiBold', lineHeight: 32, letterSpacing: -0.24, color: '#000', textAlign: 'center' },
  body: { fontSize: 15, fontFamily: 'Pretendard-Regular', lineHeight: 22, letterSpacing: -0.15, color: '#666', textAlign: 'center' },
  meter: { borderRadius: 26, backgroundColor: '#ccc', alignItems: 'center', justifyContent: 'center', height: 52, flexDirection: 'row', gap: 4, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#ff480e' },
  label: { color: '#fff', fontFamily: 'Pretendard-SemiBold', fontSize: 17, lineHeight: 24, letterSpacing: -0.17 },
  footer: { paddingHorizontal: 16, paddingVertical: 8 },
  details: { height: 52, alignItems: 'center', justifyContent: 'center' },
  illustration: { flexGrow: 1, height: 190, borderRadius: 24, marginBottom: 4 },
});
