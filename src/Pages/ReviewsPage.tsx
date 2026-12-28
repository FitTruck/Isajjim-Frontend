import React from 'react';
import { Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CardScreen } from '../components/common/Cards';
import { font } from '../components/common/typography';
import { ReviewCard } from '../components/Home/CompanyParts';
import { reviews, sampleNotice } from '../components/Home/sampleCompanies';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'Reviews'>;

export default function ReviewsPage({ navigation }: Props) {
  return (
    <CardScreen title="이사찜 후기"
      onBack={() => navigation.canGoBack() ? navigation.goBack() : navigation.replace('Main')}>
      <View style={{ gap: 12 }}>
        <View style={{ gap: 4 }}>
          <Text style={font(15, 20, 'Regular', '#666')}>고객들의 이사 경험을 예시로 확인해 보세요</Text>
          <Text style={font(13, 18, 'Regular', '#666')}>{sampleNotice}</Text>
        </View>
        {reviews.map(review => <ReviewCard key={review.title} review={review} />)}
      </View>
    </CardScreen>
  );
}
