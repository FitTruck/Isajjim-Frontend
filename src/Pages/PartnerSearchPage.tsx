import React from 'react';
import { Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CardScreen } from '../components/common/Cards';
import { font } from '../components/common/typography';
import { CompanyList } from '../components/Home/CompanyParts';
import { companies, sampleNotice } from '../components/Home/sampleCompanies';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'PartnerSearch'>;

export default function PartnerSearchPage({ navigation }: Props) {
  return (
    <CardScreen title="이사 업체 둘러보기"
      onBack={() => navigation.canGoBack() ? navigation.goBack() : navigation.replace('Main')}>
      <View style={{ gap: 4 }}>
        <Text style={font(15, 20, 'Regular', '#666')}>믿을 수 있는 이사업체를 둘러보고 비교해 보세요</Text>
        <Text style={font(13, 18, 'Regular', '#666')}>{sampleNotice}</Text>
      </View>
      <CompanyList companies={companies} onSelect={({ name }) => navigation.navigate('CompanyDetail', { name })} />
    </CardScreen>
  );
}
