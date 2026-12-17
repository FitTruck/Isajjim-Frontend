import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, Keyboard, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { MobileHeader, PrimaryButton } from '../components/common/MobileUI';
import AddressInput from '../components/UserSelectPage/AddressInput';
import LocationForm from '../components/UserSelectPage/LocationForm';
import MobileDatePicker from '../components/UserSelectPage/MobileDatePicker';
import { canReview, emptyLocation, hasLocation, hasSchedule, MoveLocation } from '../components/UserSelectPage/moveDetails';
import { useEstimate } from '../context/EstimateContext';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'UserSelect'>;
type Step = 'departureSearch' | 'departure' | 'arrivalSearch' | 'arrival' | 'date';

const previous: Record<Step, Step | undefined> = {
  departureSearch: undefined, departure: 'departureSearch',
  arrivalSearch: 'departure', arrival: 'arrivalSearch', date: 'arrival',
};

export default function UserSelect({ navigation, route }: Props) {
  const { requestData, setRequestData } = useEstimate();
  const { simulationTrucks, editStep, estimateId } = route.params ?? {};
  const saved = estimateId && requestData?.estimateId === estimateId ? requestData : null;
  const [start, setStart] = useState<MoveLocation>(saved?.startLocation ?? emptyLocation);
  const [end, setEnd] = useState<MoveLocation>(saved?.endLocation ?? emptyLocation);
  const [date, setDate] = useState(saved?.movingDate ?? null);
  const [times, setTimes] = useState(saved?.movingTimes ?? []);
  const [step, setStep] = useState<Step>(editStep || 'departureSearch');
  const [resumeReview] = useState(() => !editStep && canReview(saved));

  // The user may have completed the form while photo analysis was running.
  useEffect(() => {
    if (resumeReview && simulationTrucks) navigation.replace('FinalEstimate', { simulationTrucks });
  }, [resumeReview, navigation, simulationTrucks]);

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
    const clean = (location: MoveLocation) => ({ ...location, detailAddress: location.detailAddress?.trim() || null });
    setRequestData(current => current && current.estimateId === estimateId ? {
      ...current,
      startLocation: clean(start), endLocation: clean(end), movingDate: date, movingTimes: times,
    } : current);

    // With no simulation yet, return to the existing analysis subscription.
    if (!simulationTrucks) navigation.goBack();
    else navigation.replace('FinalEstimate', { simulationTrucks });
  };

  return (
    <SafeAreaView style={styles.container}>
      <MobileHeader
        step={calendar ? 5 : arrival ? 4 : 3} title={title} onBack={goBack}
        onClose={() => navigation.popTo('Main')}
      />
      {searching ? (
        <AddressInput key={step} label={label} address={selected.address}
          alternate={selected.alternateAddress} onSelect={selectAddress} />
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center', backgroundColor: '#fff' },
  footer: { paddingHorizontal: 16, paddingVertical: 8 },
});
