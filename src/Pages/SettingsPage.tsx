import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { RootStackParamList } from '../types/navigation';
import { useAuth } from '../context/AuthContext';
import { signOut } from '../auth/signOut';
import { unregisterFCMToken } from '../utils/fcm';
import { getMyRole } from '../api/userApi';
import { Avatar } from '../components/common/AccountUI';
import { AccountRow, Row, Section, SettingsScreen } from '../components/SettingsPage/SettingsUI';
import { useProfile } from '../components/SettingsPage/profile';
import app from '../../app.json';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

export default function SettingsPage({ navigation }: Props) {
  const { isAuthenticated } = useAuth();
  const { profile, account, error } = useProfile();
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

  const username = isAuthenticated ? profile?.name || '이사찜 회원' : '로그인';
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
            <AccountRow account={account} />
          </>
        )}
      </Section>

      <Section title="서비스 설정">
        <Row title="알림 설정" description="견적 도착, 채팅 및 혜택 알림을 관리해요"
          icon={require('../../assets/figma/a4e78197afee74de.svg')} onPress={() => navigation.navigate('NotificationSettings')} last />
      </Section>

      <Section title="고객 지원">
        <Row title="공지사항" description="서비스 업데이트와 주요 소식을 확인해요"
          icon={require('../../assets/figma/dc0df66ef717d169.svg')}
          onPress={() => navigation.navigate('Notices')} />
        <Row title="자주 묻는 질문" description="견적 요청과 이사 이용 방법을 알아보세요"
          icon={require('../../assets/figma/2d08861431352fcb.svg')}
          onPress={() => navigation.navigate('Faq')} />
        <Row title="문의하기" description="서비스 이용 중 궁금한 점을 문의해 주세요"
          icon={require('../../assets/figma/3b3229c06f73a5d3.svg')}
          onPress={() => navigation.navigate('Inquiry')} last />
      </Section>

      <Section>
        <Row title="이용약관" onPress={() => navigation.navigate('Terms')} />
        <Row title="개인정보처리방침" onPress={() => navigation.navigate('PrivacyPolicy')} />
        <Row title="오픈소스 라이선스" onPress={() => navigation.navigate('Licenses')} />
        <Row title="버전 정보" right={<Text style={styles.version}>{app.expo.version}</Text>} last />
      </Section>

      <Section>
        <Row title={isPartner ? '파트너 관리' : '파트너 신청'} last
          onPress={() => navigation.navigate(isPartner ? 'PartnerApplication' : 'PartnerSelect')} />
      </Section>

      {isAuthenticated && (
        <TouchableOpacity style={styles.logout} onPress={handleLogout} disabled={leaving} accessibilityRole="button">
          <Text style={styles.logoutText}>로그아웃</Text>
        </TouchableOpacity>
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
  version: { fontFamily: 'Pretendard-Medium', fontSize: 17, lineHeight: 24, letterSpacing: -0.17, color: '#666' },
  logout: { minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 99, backgroundColor: '#EAEAEA' },
  logoutText: { fontFamily: 'Pretendard-SemiBold', fontSize: 17, lineHeight: 24, letterSpacing: -0.17, color: '#FF383C' },
});
