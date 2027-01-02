import React from 'react';
import { Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CardScreen } from '../../../widgets/app-shell/Cards';
import { PageState } from '../../../shared/ui/PageState';
import { font } from '../../../shared/theme/typography';
import { ReviewCard } from '../../../widgets/company/CompanyParts';
import { reviews, sampleNotice, showSamples } from '../../../widgets/company/sampleCompanies';
import type { RootStackParamList } from '../../../shared/navigation/navigation';
import { goBackOr } from '../../../shared/navigation/goBackOr';

type Props = NativeStackScreenProps<RootStackParamList, 'Reviews'>;

export default function ReviewsPage({ navigation }: Props) {
  const back = () => goBackOr(navigation, 'Main');
  if (!showSamples) {
    return (
      <CardScreen title="이사찜 후기" onBack={back}>
        <PageState icon="document48" title="아직 후기가 없어요" description="이사를 마친 고객의 후기가 생기면 여기에 보여드려요" />
      </CardScreen>
    );
  }
  return (
    <CardScreen title="이사찜 후기" onBack={back}>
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
