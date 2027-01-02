import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Image } from 'expo-image';
import type { RootStackParamList } from '../../../shared/navigation/navigation';
import { font } from '../../../shared/theme/typography';
import { CompanyList, ReviewCard } from '../../../widgets/company/CompanyParts';
import { companies, reviews, showSamples } from '../../../widgets/company/sampleCompanies';

function SectionTitle({ title, badge, description, onPress }: { title: string; badge: string; description: string; onPress: () => void }) {
  return (
    <View style={styles.heading}>
      <Pressable accessibilityRole="button" style={styles.row} onPress={onPress}>
        <Text style={[font(24, 32, 'SemiBold'), styles.title]}>{title}</Text>
        <Text style={styles.sample}>{badge}</Text>
        <Image source={require('../../../../assets/figma/9399fd0eca84a93a.svg')} style={{ width: 24, height: 24 }} />
      </Pressable>
      <Text style={font(15, 20, 'Regular', '#666')}>{description}</Text>
    </View>
  );
}

export default function Discover({ width }: { width: number }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const openCompanies = () => navigation.navigate('PartnerSearch');
  const openReviews = () => navigation.navigate('Reviews');
  if (!showSamples) {
    return <SectionTitle title="이사 업체 둘러보기" badge="준비 중" description="업체 소개를 준비하고 있어요" onPress={openCompanies} />;
  }
  return (
    <>
      <SectionTitle title="이사 업체 둘러보기" badge="예시" description="이사업체를 어떻게 비교하는지 예시로 확인해 보세요"
        onPress={openCompanies} />
      <ScrollView horizontal snapToInterval={width - 24} decelerationRate="fast" showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.list} style={styles.carousel}>
        {[0, 3, 6].map(offset => (
          <View key={offset} style={{ width: width - 32, paddingRight: 8 }}>
            <CompanyList companies={companies.slice(offset, offset + 3)}
              onSelect={({ name }) => navigation.navigate('CompanyDetail', { name })} />
          </View>
        ))}
      </ScrollView>
      <SectionTitle title="이사찜 후기" badge="예시" description="고객들의 이사 경험을 예시로 확인해 보세요" onPress={openReviews} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.carousel}
        contentContainerStyle={[styles.list, { gap: 12 }]}>
        {reviews.slice(0, 2).map(review => (
          <TouchableOpacity key={review.title} accessibilityRole="button" activeOpacity={0.8}
            style={{ width: Math.min(width - 48, 282) }} onPress={openReviews}>
            <ReviewCard review={review} lines={3} />
          </TouchableOpacity>
        ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  heading: { paddingHorizontal: 16, paddingTop: 16, gap: 8 },
  title: { flexShrink: 1 },
  sample: { ...font(13, 18, 'Medium', '#666'), backgroundColor: '#e9e9e9', borderRadius: 6, overflow: 'hidden', paddingHorizontal: 6, paddingVertical: 2, marginLeft: 8 },
  carousel: { flexGrow: 0 },
  list: { gap: 8, padding: 16 },
});
