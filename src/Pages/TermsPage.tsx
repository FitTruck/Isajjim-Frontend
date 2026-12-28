import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import LegalScreen from '../components/Legal/LegalScreen';
import type { RootStackParamList } from '../types/navigation';

export default function TermsPage({ navigation }: NativeStackScreenProps<RootStackParamList, 'Terms'>) {
  return <LegalScreen document="terms" onBack={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main')} />;
}
