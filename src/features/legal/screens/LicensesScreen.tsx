import React from 'react';
import { Text } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CardScreen } from '../../../widgets/app-shell/Cards';
import { font } from '../../../shared/theme/typography';
import { Row, Section } from '../../settings/components/SettingsUI';
import type { RootStackParamList } from '../../../shared/navigation/navigation';
import { goBackOr } from '../../../shared/navigation/goBackOr';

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
    <CardScreen title="오픈소스 라이선스" onBack={() => goBackOr(navigation, 'Terms')}>
      <Section>
        {licenses.map(([name, license], index) => (
          <Row key={name} title={name} last={index === licenses.length - 1}
            right={<Text style={font(17, 24, 'Medium', '#666')}>{license}</Text>} />
        ))}
      </Section>
    </CardScreen>
  );
}
