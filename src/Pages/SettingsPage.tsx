import React, { useCallback, useState } from 'react';
import { Linking, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { RootStackParamList } from '../types/navigation';
import { useAuth } from '../context/AuthContext';
import { signOut } from '../auth/signOut';
import { unregisterFCMToken } from '../utils/fcm';
import { getMyRole } from '../api/userApi';
import { ActionSheet, Avatar } from '../components/common/AccountUI';
import { openTab } from '../components/common/openTab';
import { Row, Section, SettingsScreen } from '../components/SettingsPage/SettingsUI';
import { useProfile } from '../components/SettingsPage/profile';
import app from '../../app.json';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;
type Notice = { title: string; description: string; confirm?: string; onPress?: () => void };

export default function SettingsPage({ navigation }: Props) {
  const { isAuthenticated } = useAuth();
  const { profile, account, error } = useProfile();
  const [notice, setNotice] = useState<Notice>();
  const [isPartner, setIsPartner] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    if (isAuthenticated) {
      getMyRole().then(role => { if (active) setIsPartner(role === 'PARTNER'); }).catch(() => {});
    }
    return () => { active = false; };
  }, [isAuthenticated]));

  const handleLogout = async () => {
    setLeaving(true);
    await unregisterFCMToken();
    await signOut();
    navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
  };

  const permissions = () => {
    const help = () => setNotice({
      title: '앱 권한 관리',
      description: Platform.OS === 'web'
        ? '브라우저 주소 표시줄의 사이트 설정에서 카메라와 알림 권한을 변경할 수 있어요.'
        : '기기의 설정에서 이삿찜 앱을 선택하면 카메라, 사진 접근 권한을 확인할 수 있어요.',
    });
    if (Platform.OS === 'web') help();
    else Linking.openSettings().catch(help);
  };

  const username = isAuthenticated ? profile?.name || '이삿찜 회원' : '로그인';
  const openProfile = () => {
    if (!isAuthenticated) navigation.navigate('Login');
    else navigation.navigate('PersonalInfo');
  };

  return (
    <SettingsScreen>
      <Section>
        <TouchableOpacity accessibilityRole="button" style={styles.profile} onPress={openProfile}>
          <Avatar size={56} name={username} uri={profile?.profileImageUrl} />
          <View style={styles.user}>
            <Text style={styles.name} numberOfLines={1}>{username}</Text>
            <Text style={styles.detail}>{error ? '프로필 및 계정 관리 · 정보 확인 필요' : '프로필 및 계정 관리'}</Text>
          </View>
          <Image source={require('../../assets/figma/9399fd0eca84a93a.svg')} style={{ width: 24, height: 24 }} />
        </TouchableOpacity>
        {account && isAuthenticated && (
          <>
            <View style={styles.divider} />
            <View style={styles.profile}>
              <View style={[styles.provider, { backgroundColor: account.color }]}>
                <Image source={account.source} style={{ width: account.width, height: account.height }} />
              </View>
              <Text style={styles.account}>{account.name} 계정</Text>
              <Text style={styles.status}>연결됨</Text>
            </View>
          </>
        )}
      </Section>

      <Section title="서비스 설정">
        <Row title="알림 설정" description="견적 도착, 채팅 및 혜택 알림을 관리해요"
          icon={require('../../assets/figma/a4e78197afee74de.svg')} onPress={() => navigation.navigate('NotificationSettings')} />
        <Row title="앱 권한 관리" description="카메라, 사진 등 앱 접근 권한을 확인해요"
          icon={require('../../assets/figma/75d1585155f51ff0.svg')} onPress={permissions} last />
      </Section>

      <Section title="고객 지원">
        <Row title="공지사항" description="서비스 업데이트와 주요 소식을 확인해요"
          icon={require('../../assets/figma/dc0df66ef717d169.svg')}
          onPress={() => setNotice({ title: '공지사항', description: '현재 등록된 공지사항이 없어요.' })} />
        <Row title="자주 묻는 질문" description="견적 요청과 이사 이용 방법을 알아보세요"
          icon={require('../../assets/figma/2d08861431352fcb.svg')}
          onPress={() => setNotice({
            title: '자주 묻는 질문',
            description: '견적은 어떻게 요청하나요?\n홈에서 견적 알아보기를 눌러 사진을 올린 뒤 짐과 이사 정보를 확인해 주세요.\n\n견적 내역은 어디에서 보나요?\n하단 내역 탭에서 확인할 수 있어요.',
          })} />
        <Row title="문의하기" description="서비스 이용 중 궁금한 점을 문의해 주세요"
          icon={require('../../assets/figma/3b3229c06f73a5d3.svg')}
          onPress={() => setNotice({
            title: '문의하기', description: '이사 일정과 견적에 대한 문의는 해당 이사업체와의 채팅에서 할 수 있어요.',
            confirm: '채팅 열기', onPress: () => openTab(navigation, 'chat'),
          })} last />
      </Section>

      <Section>
        <Row title="이용약관" onPress={() => navigation.navigate('Terms')} />
        <Row title="개인정보처리방침" onPress={() => navigation.navigate('PrivacyPolicy')} />
        <Row title="오픈소스 라이선스" onPress={() => setNotice({
          title: '오픈소스 라이선스',
          description: 'React, React Native, Expo, React Navigation, Three.js, Axios · MIT\n\nFirebase · Apache 2.0\n\nPretendard · SIL Open Font License 1.1',
        })} />
        <Row title="버전 정보" right={<Text style={styles.version}>{app.expo.version}</Text>} last />
      </Section>

      <Section>
        <Row title={isPartner ? '파트너 관리' : '파트너 신청'} last={!isPartner}
          onPress={() => navigation.navigate(isPartner ? 'PartnerApplication' : 'PartnerSelect')} />
        {isPartner && <Row title="크레딧 관리" onPress={() => navigation.navigate('PartnerCredits')} last />}
      </Section>

      {isAuthenticated && (
        <TouchableOpacity style={styles.logout} onPress={handleLogout} disabled={leaving} accessibilityRole="button">
          <Text style={styles.logoutText}>로그아웃</Text>
        </TouchableOpacity>
      )}
      {notice && (
        <ActionSheet title={notice.title} description={notice.description} confirm={notice.confirm}
          onClose={() => setNotice(undefined)} onConfirm={notice.onPress && (() => {
            setNotice(undefined);
            notice.onPress?.();
          })} />
      )}
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  profile: { padding: 12, gap: 8, flexDirection: 'row', alignItems: 'center' },
  user: { flex: 1, gap: 2 },
  name: { fontFamily: 'Pretendard-SemiBold', fontSize: 17, lineHeight: 24, letterSpacing: -0.17 },
  detail: { fontFamily: 'Pretendard-Regular', fontSize: 13, lineHeight: 18, letterSpacing: -0.13, color: '#666' },
  divider: { height: 1, marginHorizontal: 12, backgroundColor: '#F2F2F2' },
  provider: { width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  account: { flex: 1, fontFamily: 'Pretendard-Medium', fontSize: 15, lineHeight: 20, letterSpacing: -0.15 },
  status: { fontFamily: 'Pretendard-Regular', fontSize: 15, lineHeight: 20, letterSpacing: -0.15, color: '#666' },
  version: { fontFamily: 'Pretendard-Medium', fontSize: 17, lineHeight: 24, letterSpacing: -0.17, color: '#666' },
  logout: { minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 99, backgroundColor: '#EAEAEA' },
  logoutText: { fontFamily: 'Pretendard-SemiBold', fontSize: 17, lineHeight: 24, letterSpacing: -0.17, color: '#FF383C' },
});
