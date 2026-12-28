import React, {useEffect, useState} from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../types/navigation';
import { useAuth } from '../context/AuthContext';
import { getRedirectPath, clearRedirectPath, getMyUserId } from '../auth/tokenStorage';
import { readWebCallbackTokens } from '../auth/webCallback';
import { registerFCMToken } from '../utils/fcm';
import { getPreferences, savePreferences } from '../utils/notificationPreferences';
import { getAgreeTerms, postAgreeTerms } from '../api/terms';
import TermsModal from '../components/common/TermsModal';

type Props = NativeStackScreenProps<RootStackParamList, 'AuthCallback'>;

// iOS에서는 로그인 브라우저가 떠 있는 동안 약관 동의 창을 띄울 수 없으므로 먼저 닫는다.
async function closeLoginBrowser() {
  if (Platform.OS !== 'ios') return;
  try { await WebBrowser.dismissBrowser(); }
  catch { /* 사용자가 이미 닫았으면 닫을 브라우저가 없다. */ }
}

export default function AuthCallbackPage({route, navigation}: Props) {
  const { login } = useAuth();
  const [tokens] = useState(() =>
    Platform.OS === 'web' ? readWebCallbackTokens(window.location) : route.params
  );
  const access = tokens?.accessToken ?? '';
  const refresh = tokens?.refreshToken ?? '';
  const [status, setStatus] = useState<'checking' | 'terms' | 'error'>('checking');

  const finish = () => {
    if (!navigation.isFocused()) return;
    login(access, refresh);
    const destination = getRedirectPath();
    clearRedirectPath();
    if (Platform.OS !== 'web') void registerFCMToken();
    const target = destination === 'EstimateDetail' ? 'Notifications'
      : destination === 'ChatRoom' ? 'MyChat'
      : destination === 'FinalEstimate' || destination === 'UserSelect' || destination === 'Result' ? 'MyEstimate'
      : destination;
    switch (target) {
      case 'Upload': case 'MyEstimate': case 'MyChat': case 'PartnerSelect':
      case 'PartnerApplication': case 'Settings':
      case 'PersonalInfo': case 'NotificationSettings': case 'PartnerSearch':
      case 'Notifications':
        navigation.reset({index: 1, routes: [{name: 'Main'}, {name: target}]});
        break;
      default:
        navigation.reset({index: 0, routes: [{name: 'Main'}]});
    }
  };

  const cancel = () => {
    clearRedirectPath();
    navigation.reset({index: 0, routes: [{name: 'Login'}]});
  };

  const check = async () => {
    setStatus('checking');
    try {
      if (await getAgreeTerms(access)) finish();
      else setStatus('terms');
    } catch {
      setStatus('error');
    }
  };

  useEffect(() => {
    if (Platform.OS === 'web') window.history.replaceState(window.history.state, '', window.location.pathname);
    const start = async () => {
      await closeLoginBrowser();
      if (!access || !refresh) navigation.reset({index: 0, routes: [{name: 'Login'}]});
      else await check();
    };
    void start();
  }, []);

  const agree = async (options: {privacy: boolean; marketing: boolean}) => {
    await postAgreeTerms(access);
    const userId = getMyUserId(access);
    const preferences = await getPreferences(userId);
    if (userId != null) await AsyncStorage.setItem('optionalPrivacy:' + userId, JSON.stringify(options.privacy));
    await savePreferences({...preferences, marketing: options.marketing}, userId);
    finish();
  };

  return (
    <SafeAreaView style={styles.container}>
      {status === 'error' ? (
        <>
          <Text style={styles.text}>약관 동의 여부를 확인하지 못했어요.</Text>
          <Pressable accessibilityRole="button" onPress={check}><Text style={styles.retry}>다시 시도</Text></Pressable>
          <Pressable accessibilityRole="button" onPress={cancel}><Text style={styles.text}>로그인으로 돌아가기</Text></Pressable>
        </>
      ) : status === 'checking' ? <ActivityIndicator size="large" color="#ff480e" /> : null}
      <TermsModal visible={status === 'terms'} onConfirm={agree} onBack={cancel} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', gap: 16},
  text: {fontFamily: 'Pretendard-Regular', fontSize: 15, color: '#666'},
  retry: {fontFamily: 'Pretendard-SemiBold', fontSize: 17, color: '#ff480e', padding: 12},
});
