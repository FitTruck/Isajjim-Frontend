import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { font } from '../components/common/typography';
import LegalScreen from '../components/Legal/LegalScreen';
import type { RootStackParamList } from '../types/navigation';

export default function TermsPage({ navigation }: NativeStackScreenProps<RootStackParamList, 'Terms'>) {
  return (
    <LegalScreen document="terms" onBack={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main')}
      footer={(
        <TouchableOpacity accessibilityRole="link" style={styles.licenses} onPress={() => navigation.navigate('Licenses')}>
          <Text style={[font(13, 18, 'Regular', '#666'), styles.link]}>오픈소스 라이선스</Text>
        </TouchableOpacity>
      )} />
  );
}

const styles = StyleSheet.create({
  licenses: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginTop: 16 },
  link: { textDecorationLine: 'underline' },
});
