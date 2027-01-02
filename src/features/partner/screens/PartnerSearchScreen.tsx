import React from 'react';
import { Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CardScreen } from '../../../widgets/app-shell/Cards';
import { useStartEstimate } from '../../../widgets/app-shell/MobileUI';
import { PageState } from '../../../shared/ui/PageState';
import { font } from '../../../shared/theme/typography';
import { CompanyList } from '../../../widgets/company/CompanyParts';
import { companies, sampleNotice, showSamples } from '../../../widgets/company/sampleCompanies';
import type { RootStackParamList } from '../../../shared/navigation/navigation';
import { goBackOr } from '../../../shared/navigation/goBackOr';

type Props = NativeStackScreenProps<RootStackParamList, 'PartnerSearch'>;

export default function PartnerSearchPage({ navigation }: Props) {
  const startEstimate = useStartEstimate();
  const back = () => goBackOr(navigation, 'Main');
  if (!showSamples) {
    return (
      <CardScreen title="이사 업체 둘러보기" onBack={back}>
        <PageState icon="search48" title="업체 소개를 준비하고 있어요"
          description={'견적을 신청하면 이사 업체가 보낸\n견적을 비교할 수 있어요'}
          action="견적 신청하기" onAction={startEstimate} />
      </CardScreen>
    );
  }
  return (
    <CardScreen title="이사 업체 둘러보기" onBack={back}>
      <View style={{ gap: 4 }}>
        <Text style={font(15, 20, 'Regular', '#666')}>믿을 수 있는 이사업체를 둘러보고 비교해 보세요</Text>
        <Text style={font(13, 18, 'Regular', '#666')}>{sampleNotice}</Text>
      </View>
      <CompanyList companies={companies} onSelect={({ name }) => navigation.navigate('CompanyDetail', { name })} />
    </CardScreen>
  );
}
