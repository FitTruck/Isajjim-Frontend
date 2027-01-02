import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import LegalScreen from '../components/LegalScreen';
import type { RootStackParamList } from '../../../shared/navigation/navigation';
import { goBackOr } from '../../../shared/navigation/goBackOr';

export default function PrivacyPolicyPage({ navigation }: NativeStackScreenProps<RootStackParamList, 'PrivacyPolicy'>) {
  return <LegalScreen document="privacy" onBack={() => goBackOr(navigation, 'Main')} />;
}
