import React from 'react';
import { Text } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CardScreen } from '../components/common/Cards';
import { font } from '../components/common/typography';
import { Row, Section } from '../components/SettingsPage/SettingsUI';
import type { RootStackParamList } from '../types/navigation';

const licenses = [
  ['React', 'MIT'],
  ['React Native', 'MIT'],
  ['Expo', 'MIT'],
  ['React Navigation', 'MIT'],
  ['axios', 'MIT'],
  ['three.js', 'MIT'],
  ['React Three Fiber', 'MIT'],
  ['Lucide', 'ISC'],
  ['Firebase', 'Apache 2.0'],
  ['Pretendard', 'OFL 1.1'],
];

export default function LicensesPage({ navigation }: NativeStackScreenProps<RootStackParamList, 'Licenses'>) {
  return (
    <CardScreen title="오픈소스 라이선스" onBack={() => navigation.canGoBack() ? navigation.goBack() : navigation.replace('Settings')}>
      <Section>
        {licenses.map(([name, license], index) => (
          <Row key={name} title={name} last={index === licenses.length - 1}
            right={<Text style={font(17, 24, 'Medium', '#666')}>{license}</Text>} />
        ))}
      </Section>
    </CardScreen>
  );
}
