import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, Keyboard, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { getMyUserId } from '../auth/tokenStorage';
import { ActionSheet } from '../components/common/AccountUI';
import { MobileHeader, PrimaryButton } from '../components/common/MobileUI';
import { PageLoading } from '../components/common/PageState';
import AddressInput from '../components/UserSelectPage/AddressInput';
import LocationForm from '../components/UserSelectPage/LocationForm';
import MobileDatePicker from '../components/UserSelectPage/MobileDatePicker';
import { canReview, emptyLocation, hasLocation, hasSchedule, MoveLocation } from '../components/UserSelectPage/moveDetails';
import { loadMoveDraft, mergeMoveDraft } from '../components/UserSelectPage/moveDraft';
import { useAnalysisFailure } from '../components/UserSelectPage/useAnalysisFailure';
import { useRememberMove } from '../components/UserSelectPage/useRememberMove';
import { useEstimate } from '../context/EstimateContext';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'UserSelect'>;
type Step = 'departureSearch' | 'departure' | 'arrivalSearch' | 'arrival' | 'date';

const previous: Record<Step, Step | undefined> = {
  departureSearch: undefined, departure: 'departureSearch',
  arrivalSearch: 'departure', arrival: 'arrivalSearch', date: 'arrival',
};

const clean = (location: MoveLocation) => ({ ...location, detailAddress: location.detailAddress?.trim() || null });

const exitTexts = {
  ask: { title: '견적 작성을 종료할까요?', description: '입력한 내용은 저장돼요\n나중에 이어서 견적을 알아볼 수 있어요', confirm: '작성 종료' },
  failed: { title: '입력한 내용을 저장하지 못했어요', description: '지금 종료하면 앱을 다시 켰을 때\n입력한 내용이 사라질 수 있어요', confirm: '저장하지 않고 종료' },
  unlinked: { title: '견적 작성을 종료할까요?', description: '연결된 견적이 없어 입력한 내용은 저장되지 않아요', confirm: '작성 종료' },
};

/** 앱을 껐다 켠 뒤 이어서 작성하면 이 기기에 저장한 주소와 일정을 먼저 불러온다. */
export default function UserSelect(props: Props) {
  const { requestData, setRequestData } = useEstimate();
  const { estimateId, editStep } = props.route.params ?? {};
  const [ready, setReady] = useState(!estimateId || requestData?.estimateId !== estimateId || !!editStep);

  useEffect(() => {
    if (ready) return;
    let active = true;
    void loadMoveDraft(getMyUserId(), estimateId).then(draft => {
      if (!active) return;
      setRequestData(prev => prev?.estimateId === estimateId ? mergeMoveDraft(prev, draft) : prev);
      setReady(true);
    });
    return () => { active = false; };
  }, [ready, estimateId, setRequestData]);

  return ready ? <MoveForm {...props} /> : <SafeAreaView style={styles.container}><PageLoading /></SafeAreaView>;
}

function MoveForm({ navigation, route }: Props) {
  const { requestData, setRequestData } = useEstimate();
  const { editStep, estimateId } = route.params ?? {};
  const saved = estimateId && requestData?.estimateId === estimateId ? requestData : null;
  const loadPlan = saved?.loadPlan;
  const [start, setStart] = useState<MoveLocation>(saved?.startLocation ?? emptyLocation);
  const [end, setEnd] = useState<MoveLocation>(saved?.endLocation ?? emptyLocation);
  const [date, setDate] = useState(saved?.movingDate ?? null);
  const [times, setTimes] = useState(saved?.movingTimes ?? []);
  const [step, setStep] = useState<Step>(editStep || 'departureSearch');
  const [resumeReview] = useState(() => !editStep && canReview(saved));
  const [linked] = useState(!!saved);
  const [locating, setLocating] = useState(false);
  const [exit, setExit] = useState<'ask' | 'saving' | 'failed' | null>(null);
  const focused = useIsFocused();
  const { failed, dismissFailure } = useAnalysisFailure(saved, locating || !focused);

  const remember = useRememberMove(estimateId, linked, step, {
    startLocation: clean(start), endLocation: clean(end), movingDate: date, movingTimes: times,
  });

  useEffect(() => {
    if (resumeReview && loadPlan) navigation.replace('FinalEstimate', { estimateId });
  }, [resumeReview, navigation, loadPlan, estimateId]);

  const arrival = step === 'arrival' || step === 'arrivalSearch';
  const searching = step === 'departureSearch' || step === 'arrivalSearch';
  const calendar = step === 'date';
  const selected = arrival ? end : start;
  const updateSelected = arrival ? setEnd : setStart;
  const label = arrival ? '도착지' : '출발지';
  const title = calendar ? '이사 희망 날짜' : `${label} ${searching ? '선택' : '상세'}`;
  const ready = calendar ? hasSchedule(date, times) : hasLocation(selected);

  const goBack = useCallback(() => {
    Keyboard.dismiss();
    const target = previous[step];
    if (target) setStep(target);
    else if (navigation.canGoBack()) navigation.goBack();
    else navigation.replace('Main');
  }, [navigation, step]);

  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { goBack(); return true; });
    return () => sub.remove();
  }, [goBack]));

  const selectAddress = (address: string, alternate?: string) => {
    Keyboard.dismiss();
    if (address !== selected.address) updateSelected({ ...emptyLocation, address, alternateAddress: alternate });
    setLocating(false);
    setStep(arrival ? 'arrival' : 'departure');
  };

  const next = () => {
    Keyboard.dismiss();
    if (!ready) return;
    if (step === 'departure') {
      setStep(end.address ? 'arrival' : 'arrivalSearch');
      return;
    }
    if (step === 'arrival') {
      setStep('date');
      return;
    }

    if (!saved) {
      navigation.replace('Upload');
      return;
    }
    remember().catch(() => {});
    if (!loadPlan) navigation.goBack();
    else navigation.replace('FinalEstimate', { estimateId });
  };

  const leave = async () => {
    if (linked && exit !== 'failed') {
      setExit('saving');
      try {
        await remember();
      } catch {
        setExit('failed');
        return;
      }
    }
    setExit(null);
    if (navigation.isFocused()) navigation.popTo('Main');
  };

  const returnToPhotos = () => {
    dismissFailure();
    setRequestData(prev => prev?.estimateId === estimateId ? { ...prev, analysisFailed: true } : prev);
    navigation.popTo('Upload');
  };

  return (
    <SafeAreaView style={styles.container}>
      <MobileHeader
        step={calendar ? 5 : arrival ? 4 : 3} title={title} onBack={goBack}
        onClose={() => { Keyboard.dismiss(); setExit('ask'); }}
      />
      {searching ? (
        <AddressInput key={step} label={label} address={selected.address}
          alternate={selected.alternateAddress} onSelect={selectAddress}
          locating={locating} onLocatingChange={setLocating} />
      ) : calendar ? (
        <MobileDatePicker value={date} times={times} onSelect={(day, slots) => { setDate(day); setTimes(slots); }} />
      ) : (
        <LocationForm
          key={step} value={selected} arrival={arrival}
          onEditAddress={() => setStep(arrival ? 'arrivalSearch' : 'departureSearch')}
          onChange={changes => updateSelected(current => ({ ...current, ...changes }))}
        />
      )}
      {!searching && (
        <View style={styles.footer}>
          <PrimaryButton label="다음" onPress={next} disabled={!ready} />
        </View>
      )}
      {(exit || failed) && (
        <ActionSheet
          stacked
          {...(exit ? {
            ...exitTexts[!linked ? 'unlinked' : exit === 'failed' ? 'failed' : 'ask'],
            cancel: '작성 화면으로 돌아가기', busy: exit === 'saving', onClose: () => setExit(null), onConfirm: leave,
          } : {
            title: '사진 분석에 실패했어요',
            description: '사진을 다시 확인해 주세요\n입력하던 주소는 그대로 남아 있어요',
            confirm: '사진으로 돌아가기', cancel: '주소 계속 입력하기', onClose: dismissFailure, onConfirm: returnToPhotos,
          })}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center', backgroundColor: '#fff' },
  footer: { paddingHorizontal: 16, paddingVertical: 8 },
});
