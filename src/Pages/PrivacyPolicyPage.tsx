import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import LegalScreen from '../components/Legal/LegalScreen';
import type { RootStackParamList } from '../types/navigation';

export default function PrivacyPolicyPage({ navigation }: NativeStackScreenProps<RootStackParamList, 'PrivacyPolicy'>) {
  return <LegalScreen document="privacy" onBack={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main')} />;
}
