import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import LegalScreen from '../components/Legal/LegalScreen';
import type { RootStackParamList } from '../types/navigation';
import { goBackOr } from '../utils/goBackOr';

export default function PrivacyPolicyPage({ navigation }: NativeStackScreenProps<RootStackParamList, 'PrivacyPolicy'>) {
  return <LegalScreen document="privacy" onBack={() => goBackOr(navigation, 'Main')} />;
}
