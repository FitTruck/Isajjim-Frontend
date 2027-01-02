import React, {useEffect, useState} from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../shared/navigation/navigation';
import { useAuth } from '../../../shared/session/AuthContext';
import { closeLoginBrowser } from '../lib/closeLoginBrowser';
import { getRedirectPath, clearRedirectPath, getMyUserId } from '../../../shared/session/tokenStorage';
import { readWebCallbackTokens } from '../lib/webCallback';
import { registerFCMToken } from '../../notification/lib/fcm';
import { getPreferences, savePreferences } from '../../notification/lib/notificationPreferences';
import { postAppLogin, type Session } from '../api/appLogin';
import { getAgreeTerms, postAgreeTerms } from '../api/terms';
import TermsModal from '../../legal/components/TermsModal';

type Props = NativeStackScreenProps<RootStackParamList, 'AuthCallback'>;

export default function AuthCallbackPage({route, navigation}: Props) {
  const { login } = useAuth();
  const [tokens] = useState(() =>
    Platform.OS === 'web' ? readWebCallbackTokens(window.location) : route.params
  );
  const access = tokens?.accessToken ?? '';
  const refresh = tokens?.refreshToken ?? '';
  const appLogin = Platform.OS === 'web' ? undefined : route.params?.appLogin;
  const [status, setStatus] = useState<'checking' | 'terms' | 'error'>('checking');

  const finish = (session: Session) => {
    if (!navigation.isFocused()) return;
    login(session.accessToken, session.refreshToken);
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
      const session = appLogin
        ? await postAppLogin(appLogin, false)
        : await getAgreeTerms(access) ? { accessToken: access, refreshToken: refresh } : null;
      if (session) finish(session);
      else setStatus('terms');
    } catch {
      setStatus('error');
    }
  };

  useEffect(() => {
    if (Platform.OS === 'web') window.history.replaceState(window.history.state, '', window.location.pathname);
    const start = async () => {
      await closeLoginBrowser();
      // 서버는 로그인 실패도 토큰 없이 이 주소로 알린다.
      if (!appLogin && (!access || !refresh)) navigation.reset({index: 0, routes: [{name: 'Login', params: {failed: true}}]});
      else await check();
    };
    void start();
  }, []);

  const agree = async (options: {privacy: boolean; marketing: boolean}) => {
    let session: Session | null = { accessToken: access, refreshToken: refresh };
    if (appLogin) session = await postAppLogin(appLogin, true);
    else await postAgreeTerms(access);
    if (!session) return;
    const userId = getMyUserId(session.accessToken);
    const preferences = await getPreferences(userId);
    if (userId != null) await AsyncStorage.setItem('optionalPrivacy:' + userId, JSON.stringify(options.privacy));
    await savePreferences({...preferences, marketing: options.marketing}, userId);
    finish(session);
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
