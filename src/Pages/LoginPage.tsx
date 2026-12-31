import React, {useEffect, useState} from 'react';
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BACKEND_DOMAIN } from '../utils/Server';
import { loginWithKakaoApp } from '../auth/kakaoApp';
import { clearRedirectPath, getLastProvider, setLastProvider } from '../auth/tokenStorage';
import { useAuth } from '../context/AuthContext';
import type { RootStackParamList } from '../types/navigation';
import { BrandMark, Wordmark } from '../components/common/Brand';
import { RoundButton } from '../components/common/MobileUI';
import { Toast } from '../components/common/Toast';

const providers = [
  { id: 'apple', label: 'Apple', backgroundColor: '#000', color: '#fff', source: require('../../assets/figma/0eaf5073568b368b.svg'), width: 17.3, height: 21.26 },
  { id: 'kakao', label: '카카오', backgroundColor: '#fee500', color: '#000000e6', source: require('../../assets/figma/606b6985227cbc37.svg'), width: 20, height: 18.34 },
  { id: 'naver', label: '네이버', backgroundColor: '#1ec800', color: '#fff', source: require('../../assets/figma/2cf907b633f428ec.svg'), width: 24, height: 24 },
  { id: 'google', label: 'Google', backgroundColor: '#f6f6f6', color: '#000', source: require('../../assets/figma/2e3b9d694db363ed.svg'), width: 20, height: 20 },
] as const;

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export default function LoginPage({ navigation, route }: Props) {
  const { isAuthenticated, isLoading } = useAuth();
  const [message, setMessage] = useState('');
  const lastProvider = getLastProvider();
  const failed = route.params?.failed;

  useEffect(() => {
    if (!failed) return;
    setMessage('로그인하지 못했어요\n다시 시도해 주세요');
    // 한 번만 알리고, 웹 주소에도 남기지 않는다.
    navigation.setParams({ failed: undefined });
  }, [failed, navigation]);

  useEffect(() => {
    if (!isLoading && isAuthenticated && navigation.isFocused()) navigation.replace('Main');
  }, [isAuthenticated, isLoading, navigation]);

  const leave = () => {
    clearRedirectPath();
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.replace('Main');
  };

  const openOAuth = async (provider: typeof providers[number]['id']) => {
    if (provider === 'apple') {
      setMessage('Apple 로그인은 준비 중이에요\n다른 방법으로 로그인해 주세요');
      return;
    }
    setMessage('');
    setLastProvider(provider);
    if (provider === 'kakao' && Platform.OS !== 'web') {
      const result = await loginWithKakaoApp();
      if (result === 'canceled' || !navigation.isFocused()) return;
      if (result !== 'unavailable') return navigation.navigate('AuthCallback', { kakaoIdToken: result.idToken });
    }
    const redirect = Platform.OS === 'web' ? window.location.origin + '/oauth2/callback' : 'isajjim://oauth2/callback';
    const url = `${BACKEND_DOMAIN}/oauth2/authorization/${provider}?redirect_uri=${encodeURIComponent(redirect)}`;
    if (Platform.OS === 'web') window.location.assign(url);
    else {
      try { await WebBrowser.openBrowserAsync(url); }
      catch { setMessage('로그인 화면을 열 수 없어요\n다시 시도해 주세요'); }
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <RoundButton label="로그인하지 않고 돌아가기" icon="close" onPress={leave} />
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <BrandMark />
          <View style={styles.wordmark}>
            <Wordmark large />
          </View>
          <Text style={styles.subtitle}>사진 한 장으로 끝내는 AI 이사 견적</Text>
        </View>

        <View style={styles.buttons}>
          {providers.map(({ id, label, backgroundColor, color, source, width, height }) => (
            <TouchableOpacity key={id} accessibilityRole="button" accessibilityLabel={label + '로 시작하기' + (id === 'apple' ? ' (준비 중)' : '')}
              style={[styles.button, {backgroundColor}]} disabled={isLoading} activeOpacity={0.8} onPress={() => openOAuth(id)}>
              <View style={styles.icon}><Image source={source} style={{width, height}} /></View>
              <Text style={[styles.label, {color}]}>{label}로 시작하기{id === 'apple' && ' (준비 중)'}</Text>
              {lastProvider === id && (
                <View pointerEvents="none" style={styles.recent}>
                  <Text style={styles.recentText}>최근에 로그인 했어요</Text>
                  <Image source={require('../../assets/figma/25a8816fe71cef95.svg')} style={{width: 52, height: 12}} />
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
      {message !== '' && <Toast message={message} onClose={() => setMessage('')} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: 'white'},
  header: {alignItems: 'flex-end', paddingHorizontal: 16, paddingBottom: 8},
  content: {flexGrow: 1, alignItems: 'center', paddingHorizontal: 16},
  hero: {flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 40, gap: 16},
  wordmark: {height: 48, justifyContent: 'center'},
  subtitle: {fontFamily: 'Pretendard-Regular', fontSize: 17, lineHeight: 24, letterSpacing: -0.17, color: '#666'},
  buttons: {width: '100%', maxWidth: 480, gap: 16, paddingVertical: 8},
  button: {minHeight: 52, borderRadius: 99, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 42},
  label: {fontFamily: 'Pretendard-SemiBold', fontSize: 17, lineHeight: 24, letterSpacing: -0.17},
  icon: {position: 'absolute', left: 14, width: 24, height: 24, alignItems: 'center', justifyContent: 'center'},
  recent: {position: 'absolute', top: -30, left: 0},
  recentText: {color: '#fff', fontFamily: 'Pretendard-SemiBold', fontSize: 13, lineHeight: 18, letterSpacing: -0.13, backgroundColor: '#ff480ecc', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, overflow: 'hidden', boxShadow: '0 4px 8px #00000029'},
});
