import React, { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useIsFocused } from '@react-navigation/native';
import { RootStackParamList } from '../../../shared/navigation/navigation';
import { useEstimate } from '../model/EstimateContext';
import KeyboardAvoider from '../../../shared/ui/KeyboardAvoider';
import { MobileHeader, PrimaryButton } from '../../../widgets/app-shell/MobileUI';
import InventoryEditor from '../../inventory/components/InventoryEditor';
import LeaveSheet from '../../inventory/components/LeaveSheet';
import TruckSummary from '../../inventory/components/TruckSummary';
import { useInventory } from '../../inventory/hooks/useInventory';
import { useTruckEstimate } from '../../inventory/hooks/useTruckEstimate';
import { goBackOr } from '../../../shared/navigation/goBackOr';

type Props = NativeStackScreenProps<RootStackParamList, 'Result'>;

export default function Result({ navigation }: Props) {
  const { requestData } = useEstimate();
  const { top, bottom } = useSafeAreaInsets();
  const focused = useIsFocused();
  const [review, setReview] = useState(!!requestData?.loadPlan);
  const [closing, setClosing] = useState(false);
  const [grouped, setGrouped] = useState(false);
  const inventory = useInventory();
  const { images, entries, busy, hasBoxes, renamed, patchEntries, changeBox } = inventory;

  const estimateId = requestData?.estimateId;
  const boxType = requestData?.boxType;
  const reviewing = review && entries.some(entry => entry.quantity > 0);
  const { estimate, calculating, failed } = useTruckEstimate({
    enabled: reviewing, saved: requestData?.loadPlan, entries, boxType,
    modelVersion: requestData?.analysisResult?.data.modelVersion,
  });

  function onBack() {
    if (review) setReview(false);
    else goBackOr(navigation, 'Main');
  }

  useEffect(() => {
    if (!focused || !review) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      setReview(false);
      return true;
    });
    return () => listener.remove();
  }, [focused, review]);

  function remember() {
    if (!calculating && estimate?.ready) inventory.rememberPlan(estimate);
  }

  return (
    <KeyboardAvoider style={[styles.container, { paddingTop: top }]}>
      <View style={[styles.frame, { paddingBottom: Math.max(8, bottom) }]}>
        <MobileHeader title={review ? '분석 결과' : '이삿짐 확인'} step={2} onBack={onBack} onClose={() => setClosing(true)} />
        {!estimateId || !images.length ? (
          <View style={styles.empty}>
            <Text style={styles.title}>분석할 사진이 없어요</Text>
            <PrimaryButton label="사진 추가하기" onPress={() => navigation.replace('Upload')} />
          </View>
        ) : reviewing ? (
          <View style={styles.review}>
            {estimate && <TruckSummary
              estimate={estimate} automatic={!boxType} onChangeBox={changeBox} onEdit={() => setReview(false)}
              onChangeTransport={(entry, patch) => patchEntries([entry], patch)}
              onContinue={() => {
                if (calculating) return;
                remember();
                navigation.navigate('UserSelect', { estimateId });
              }}
            />}
            {failed && (
              <View style={styles.empty}>
                <Text style={styles.title}>트럭을 계산하지 못했어요</Text>
                <PrimaryButton label="이삿짐 다시 확인하기" onPress={() => setReview(false)} />
              </View>
            )}
            {calculating && (
              <View accessibilityRole="progressbar" aria-live="polite" style={styles.calculating}>
                <ActivityIndicator color="#ff480e" />
                <Text style={styles.description}>짐에 맞는 트럭을 계산하고 있어요</Text>
              </View>
            )}
          </View>
        ) : (
          <InventoryEditor
            inventory={inventory} photos={requestData?.images ?? []}
            grouped={grouped} onGroup={setGrouped} onNext={() => setReview(true)}
          />
        )}
      </View>
      {closing && (
        <LeaveSheet hasLocalEdits={renamed || hasBoxes} busy={busy} onClose={() => setClosing(false)} onLeave={() => {
          remember();
          setClosing(false);
          navigation.popTo('Main');
        }} />
      )}
    </KeyboardAvoider>
  );
}

const styles = StyleSheet.create({
  review: { flex: 1 },
  calculating: {
    ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', gap: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
  },
  container: { flex: 1, backgroundColor: '#fff' },
  frame: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: 560 },
  empty: { flex: 1, padding: 16, justifyContent: 'center', gap: 20 },
  title: { color: '#000', fontSize: 24, lineHeight: 32, fontFamily: 'Pretendard-SemiBold', letterSpacing: -0.24, textAlign: 'center' },
  description: { fontFamily: 'Pretendard-Regular', fontSize: 17, lineHeight: 24, letterSpacing: -0.17, color: '#666', textAlign: 'center' },
});
