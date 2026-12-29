import React from 'react';
import { Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Card, CardScreen, InfoRow } from '../components/common/Cards';
import { PageState } from '../components/common/PageState';
import { font } from '../components/common/typography';
import { CompanySummary, ReviewCard } from '../components/Home/CompanyParts';
import { companies, reviews, sampleNotice, showSamples } from '../components/Home/sampleCompanies';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'CompanyDetail'>;

export default function CompanyDetailPage({ navigation, route }: Props) {
  const company = showSamples && companies.find(({ name }) => name === route.params.name);
  return (
    <CardScreen title="업체 상세" onBack={navigation.goBack}>
      {!company ? <PageState icon="search48" title="업체를 찾을 수 없어요" description="업체 목록에서 다시 선택해 주세요" /> : (
        <>
          <Card>
            <CompanySummary company={company} />
            <Text style={font(15, 22, 'Regular', '#666')}>{company.intro}</Text>
            <Text style={font(13, 18, 'Regular', '#666')}>{sampleNotice}</Text>
          </Card>
          <Card title="업체 정보">
            {company.info.map(({ label, value }) => <InfoRow key={label} label={label} value={value} />)}
          </Card>
          <Text style={font(20, 28, 'SemiBold')}>이용 후기 {company.reviewCount}</Text>
          <View style={{ gap: 12 }}>
            {reviews.slice(0, 3).map(review => <ReviewCard key={review.title} review={review} />)}
          </View>
        </>
      )}
    </CardScreen>
  );
}
