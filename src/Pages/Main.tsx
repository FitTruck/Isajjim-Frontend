import React from 'react';
import { View, Text, StyleSheet, useWindowDimensions, ScrollView, Platform } from 'react-native';
import Header from '../components/common/Header';
import MyTouch from '../components/common/MyTouch';
import ImageComparisonSlider from '../components/IntroPage/ImageComparisonSlider';
import MobileHome from '../components/Home/MobileHome';
import { useStartEstimate } from '../components/common/MobileUI';

export default function Main() {
  const { width } = useWindowDimensions();
  const handleStart = useStartEstimate();
  if (width < 768 || Platform.OS !== 'web') return <MobileHome />;

  const textContent = (
    <View style={styles.textContent}>
      <Text style={styles.title}>
        AI 견적 산출 서비스{'\n'}
        <Text style={{ color: '#F0893B' }}>이삿찜</Text>
      </Text>
      <Text style={styles.subtitle}>
        이삿짐 사진을 업로드하면{'\n'}
        AI가 가구를 자동으로 분석하여{'\n'}
        최적의 이사 견적을 알려드립니다.
      </Text>
      <MyTouch
        style={styles.startButton}
        onPress={handleStart}
      >
        <Text style={styles.startButtonText}>시작하기</Text>
      </MyTouch>
    </View>
  );

  const imageContent = (
    <View style={styles.imageContainer}>
      <ImageComparisonSlider
        beforeImage={require('../../assets/intro.jpg')}
        afterImage={require('../../assets/intro_3d.gif')}
        initialSlide={0.8}
      />
    </View>
  );

  return (
    <View style={styles.container}>
      <Header />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.contentWrapper}>
          <View style={styles.textSection}>
            {textContent}
          </View>
          <View style={styles.visualSection}>
            {imageContent}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'white',
  },
  scrollContent: {
    flexGrow: 1,
    paddingTop: 65, // 헤더 높이만큼 여백 추가
    alignItems: 'center',
  },

  // ── Desktop ──────────────────────────────────────────
  contentWrapper: {
    flexDirection: 'row',
    flex: 1,
    paddingTop: 100,
    alignItems: 'flex-start',
    justifyContent: 'center',
    width: '100%',
    maxWidth: 1600,
    alignSelf: 'center',
  },
  textSection: {
    flex: 0.8,
    paddingHorizontal: 40,
    alignItems: 'flex-start',
    justifyContent: 'center',
    paddingTop: 40,
  },
  textContent: {
    maxWidth: 600,
  },
  visualSection: {
    flex: 1.2,
    justifyContent: 'flex-start',
    alignItems: 'stretch',
    paddingRight: 40,
  },
  imageContainer: {
    width: '100%',
    borderRadius: 30,
    overflow: 'hidden',
  },

  // ── Typography ───────────────────────────────────────
  title: {
    fontSize: 64,
    fontWeight: '600',
    color: '#111',
    marginBottom: 24,
    lineHeight: 80,
    textAlign: 'left',
  },
  subtitle: {
    fontSize: 20,
    fontWeight: '400',
    color: '#666',
    marginBottom: 40,
    lineHeight: 32,
    textAlign: 'left',
  },

  // ── Button ───────────────────────────────────────────
  startButton: {
    height: 48,
    backgroundColor: '#F36845',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    width: '50%',
  },
  startButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
});
