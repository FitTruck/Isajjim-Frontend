import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { initialWindowMetrics, SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { brand, MobileHeader } from '../common/MobileUI';

const listings = [
  { name: '한결익스프레스', logo: require('../../../assets/figma/d8fe33d9c64dca80.png') },
  { name: '대한포장이사', logo: require('../../../assets/figma/ecb44a9ad217bd48.png') },
  { name: '하늘이사', logo: require('../../../assets/figma/6465e1f9db78491b.png') },
  { name: '한빛이사서비스', logo: require('../../../assets/figma/3e3192917f218c2f.png') },
  { name: '정직한포장이사', logo: require('../../../assets/figma/694425779b29e0bb.png') },
  { name: '좋은날이사', logo: require('../../../assets/figma/bd90debe2cf464dc.png') },
  { name: '대성트랜스', logo: require('../../../assets/figma/0c51544f8095d77d.png') },
  { name: '우리동네익스프레스', logo: require('../../../assets/figma/3841fe5bba45568d.png') },
  { name: '빠른손 이사', logo: require('../../../assets/figma/18a9e1cccce1c309.png') },
];

const reviews = [
  {
    title: '여러 군데 알아볼 필요 없어서 좋았어요',
    text: '이사업체마다 일일이 짐 설명하는 게 번거로웠는데 사진으로 한 번 정리해 놓으니까 편하더라고요. 견적도 비교해 보고 가격이랑 후기 괜찮은 곳으로 선택했어요',
    meta: ['이*현님', '가정 이사', '1일 전'],
  },
  {
    title: '처음 이사하는데 정말 편했어요',
    text: '사진으로 짐을 확인하고 여러 업체를 비교할 수 있어서 좋았어요. 덕분에 처음 하는 이사도 수월하게 준비했어요',
    meta: ['김*수님', '원룸 이사', '1개월 전'],
  },
];

function SectionTitle({title, description, onPress}: {title: string; description: string; onPress: () => void}) {
  return (
    <View style={styles.heading}>
      <Pressable accessibilityRole="button" style={styles.row} onPress={onPress}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.sample}>예시</Text>
        <Image source={require('../../../assets/figma/9399fd0eca84a93a.svg')} style={{width: 24, height: 24}} />
      </Pressable>
      <Text style={styles.body}>{description}</Text>
    </View>
  );
}

function Star() {
  return <Image source={require('../../../assets/figma/8f44eb1e86809120.svg')} style={{width: 20, height: 20}} />;
}

function Rating() {
  return (
    <View style={[styles.row, { gap: 2 }]}>
      <Star /><Text style={[styles.body, {color: brand}]}>4.6</Text><Text style={styles.body}>(451)</Text>
    </View>
  );
}

function Review({review, full = false}: {review: typeof reviews[number]; full?: boolean}) {
  return (
    <View style={styles.review}>
      <View style={styles.row}>{[1,2,3,4,5].map(i => <Star key={i} />)}</View>
      <View style={{gap: 8}}>
        <Text style={styles.name}>{review.title}</Text>
        <Text style={[styles.body, {lineHeight: 22}]} numberOfLines={full ? undefined : 3}>{review.text}</Text>
      </View>
      <View style={[styles.row, {gap: 4}]}>
        {review.meta.map((value, i) => (
          <React.Fragment key={value}>
            {i > 0 && <Image source={require('../../../assets/figma/fa59d04cf333656b.svg')} style={{width: 2, height: 2}} />}
            <Text style={styles.meta}>{value}</Text>
          </React.Fragment>
        ))}
      </View>
    </View>
  );
}

export default function Discover({ width, onBrowse }: {width: number; onBrowse: () => void}) {
  const [detail, setDetail] = useState<typeof listings[number] | 'reviews' | null>(null);
  const close = () => setDetail(null);
  const browse = () => { close(); onBrowse(); };
  return (
    <>
      <SectionTitle title="이사 업체 둘러보기" description="이사업체를 어떻게 비교하는지 예시로 확인해 보세요" onPress={onBrowse} />
      <ScrollView horizontal snapToInterval={width - 24} decelerationRate="fast" showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.list} style={styles.carousel}>
        {[0, 3, 6].map(offset => (
          <View key={offset} style={{width: width - 32, paddingRight: 8}}>
            {listings.slice(offset, offset + 3).map((company, index) => (
              <React.Fragment key={company.name}>
                {index > 0 && <View style={styles.divider} />}
                <TouchableOpacity activeOpacity={0.7} accessibilityRole="button" style={styles.company}
                  accessibilityLabel={company.name + ' 상세 보기'} onPress={() => setDetail(company)}>
                  <Image source={company.logo} style={styles.logo} />
                  <View style={{flex: 1, gap: 4}}>
                    <Text style={styles.name} numberOfLines={1}>{company.name}</Text>
                    <Rating />
                  </View>
                  <Text style={styles.link}>상세 보기</Text>
                </TouchableOpacity>
              </React.Fragment>
            ))}
          </View>
        ))}
      </ScrollView>
      <SectionTitle title="이사찜 후기" description="고객들의 이사 경험을 예시로 확인해 보세요" onPress={() => setDetail('reviews')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.carousel}
        contentContainerStyle={[styles.list, {gap: 12}]}>
        {reviews.map(review => (
          <TouchableOpacity key={review.title} style={{width: Math.min(width - 48, 282)}} onPress={() => setDetail('reviews')} activeOpacity={0.8}>
            <Review review={review} />
          </TouchableOpacity>
        ))}
      </ScrollView>
      <Modal visible={detail !== null} animationType="slide" onRequestClose={close}>
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
          <SafeAreaView style={styles.overlay}>
            <MobileHeader title={detail === 'reviews' ? '이사찜 후기' : '업체 상세'} onBack={close} />
            <ScrollView contentContainerStyle={styles.details}>
              {detail === 'reviews' ? reviews.map(review => <Review review={review} key={review.title} full />) : detail && (
                <>
                  <Image source={detail.logo} style={{width: '100%', aspectRatio: 1, borderRadius: 20}} />
                  <Text style={styles.title}>{detail.name}</Text>
                  <Rating />
                  <Pressable accessibilityRole="button" onPress={browse}><Text style={styles.link}>이사 업체 둘러보기</Text></Pressable>
                </>
              )}
              <Text style={styles.meta}>업체와 후기는 예시 데이터입니다.</Text>
            </ScrollView>
          </SafeAreaView>
        </SafeAreaProvider>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  heading: { paddingHorizontal: 16, paddingTop: 16, gap: 8 },
  title: { flexShrink: 1, fontFamily: 'Pretendard-SemiBold', fontSize: 24, lineHeight: 32, letterSpacing: -0.24 },
  sample: { fontFamily: 'Pretendard-Medium', fontSize: 13, lineHeight: 18, letterSpacing: -0.13, color: '#666', backgroundColor: '#e9e9e9', borderRadius: 6, overflow: 'hidden', paddingHorizontal: 6, paddingVertical: 2, marginLeft: 8 },
  body: { fontFamily: 'Pretendard-Regular', fontSize: 15, lineHeight: 20, color: '#666', letterSpacing: -0.15 },
  carousel: { flexGrow: 0 },
  list: { gap: 8, padding: 16 },
  company: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  logo: { width: 64, height: 64, borderRadius: 12, borderWidth: 0.5, borderColor: '#00000008' },
  name: { fontFamily: 'Pretendard-Medium', fontSize: 17, lineHeight: 24, letterSpacing: -0.17 },
  link: { fontFamily: 'Pretendard-Medium', fontSize: 15, lineHeight: 20, letterSpacing: -0.15, color: '#444', backgroundColor: '#e9e9e9', borderRadius: 10, overflow: 'hidden', paddingVertical: 6, paddingHorizontal: 10, textAlign: 'center' },
  divider: { marginVertical: 8, marginLeft: 76, height: 1, backgroundColor: '#e8e8e8' },
  review: { backgroundColor: 'white', gap: 12, padding: 12, borderRadius: 16 },
  meta: { fontFamily: 'Pretendard-Regular', fontSize: 13, lineHeight: 18, letterSpacing: -0.13, color: '#666' },
  overlay: {flex: 1, backgroundColor: '#f6f6f6'},
  details: {maxWidth: 520, alignSelf: 'center', width: '100%', gap: 12, padding: 16},
});
