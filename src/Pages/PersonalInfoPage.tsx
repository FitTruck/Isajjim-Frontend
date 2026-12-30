import React, { useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';
import api from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';
import { ActionSheet, Avatar, MenuSheet } from '../components/common/AccountUI';
import { NameInput } from '../components/SettingsPage/NameInput';
import { AccountRow, Section, SettingsScreen, Row } from '../components/SettingsPage/SettingsUI';
import { clearAllMoveDrafts } from '../components/UserSelectPage/moveDraft';
import { getMyUserId } from '../auth/tokenStorage';
import { useProfile, uploadProfileImage } from '../components/SettingsPage/profile';
import { useLogout } from '../components/SettingsPage/useLogout';

type Props = NativeStackScreenProps<RootStackParamList, 'PersonalInfo'>;
type Dialog = 'name' | 'photo' | 'phone' | 'account' | 'withdraw' | 'done' | 'error';

// iOS는 시트가 닫히는 동안 다른 화면을 띄우지 못한다. 그때 사진첩이나 오류 시트를 열면
// 아무 반응이 없어 닫힐 때까지 기다린다.
const SHEET_CLOSE_MS = Platform.OS === 'ios' ? 600 : 0;

export default function PersonalInfoPage({ navigation }: Props) {
  const { profile, account, error, reload } = useProfile();
  const { logout: endSession } = useAuth();
  const { leaving, logout } = useLogout();
  const [dialog, setDialog] = useState<Dialog>();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const picking = useRef(false);
  const close = () => setDialog(undefined);
  const closeAndWait = () => {
    close();
    return new Promise(resolve => setTimeout(resolve, SHEET_CLOSE_MS));
  };

  const save = async (operation: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await operation();
      close();
      reload();
    } catch {
      setDialog('error');
    } finally {
      setBusy(false);
    }
  };

  const pickPhoto = async () => {
    if (picking.current) return;
    picking.current = true;
    try {
      if (dialog) {
        await closeAndWait();
        if (!navigation.isFocused()) return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8,
      });
      if (!result.canceled) await save(() => uploadProfileImage(result.assets[0]));
    } catch {
      setDialog('error');
    } finally {
      picking.current = false;
    }
  };

  const removePhoto = async () => {
    await closeAndWait();
    await save(() => api.delete('/api/v1/users/profile-image'));
  };

  const withdraw = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const owner = getMyUserId();
      await api.delete('/api/v1/users/withdrawal');
      await clearAllMoveDrafts(owner);
      endSession();
      setDialog('done');
    } catch {
      setDialog('error');
    } finally {
      setBusy(false);
    }
  };

  const home = () => navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
  const accountLabel = account ? account.name + ' 계정 연결됨' : '소셜 로그인';

  return (
    <SettingsScreen title="프로필 및 계정 관리">
      <View style={styles.profile}>
        <Avatar size={128} name={profile?.name || '회원'} uri={profile?.profileImageUrl} />
        <TouchableOpacity accessibilityRole="button" disabled={busy} style={styles.change}
          onPress={error ? reload : profile?.profileImageUrl ? () => setDialog('photo') : pickPhoto}>
          {busy && !dialog ? <ActivityIndicator color="#FF480E" /> :
            <Text style={styles.label}>{error ? '프로필 다시 불러오기' : '사진 변경'}</Text>}
        </TouchableOpacity>
      </View>
      <Section title="기본 정보">
        <Row above="이름" title={profile?.name || '이름 설정'} onPress={() => {
          setName(profile?.name ?? '');
          setDialog('name');
        }} />
        <Row above="휴대전화 번호" title={profile?.phoneNumber || '정보 없음'}
          onPress={() => setDialog('phone')} last />
      </Section>
      <Section title="계정 관리">
        <Row title="로그인 계정" description={accountLabel} onPress={() => setDialog('account')} />
        <Row title="회원 탈퇴" description="계정 탈퇴 및 개인정보 처리 안내" onPress={() => setDialog('withdraw')} last />
      </Section>

      {dialog === 'name' && (
        <ActionSheet title="이름 변경" confirm="저장" onClose={close} busy={busy}
          disabled={!name.trim() || name.trim() === profile?.name}
          onConfirm={() => save(() => api.patch('/api/v1/users/name', { name: name.trim() }))}>
          <NameInput value={name} onChange={setName} editable={!busy} />
        </ActionSheet>
      )}
      {dialog === 'photo' && (
        <MenuSheet onClose={close} items={[
          { icon: 'image24', label: '사진첩에서 고르기', onPress: pickPhoto },
          { icon: 'person24', label: '기본 이미지로 바꾸기', onPress: removePhoto },
        ]} />
      )}
      {dialog === 'phone' && (
        <ActionSheet title="휴대전화 번호" description="연결된 소셜 계정의 설정에서 휴대전화 번호를 확인해 주세요." onClose={close} />
      )}
      {dialog === 'account' && (
        <ActionSheet title="로그인 계정" description={account ? undefined : accountLabel} confirm="닫기"
          busy={leaving} onClose={close}>
          {account && <View style={styles.account}><AccountRow account={account} /></View>}
          <View style={styles.accountActions}>
            <TouchableOpacity accessibilityRole="button" disabled={leaving} style={styles.accountAction}
              onPress={() => logout({ switchAccount: true })}>
              <Text style={styles.accountActionText}>다른 계정으로 로그인</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" disabled={leaving} style={styles.accountAction} onPress={() => logout()}>
              <Text style={[styles.accountActionText, styles.logout]}>로그아웃</Text>
            </TouchableOpacity>
          </View>
        </ActionSheet>
      )}
      {dialog === 'withdraw' && (
        <ActionSheet title="정말 탈퇴하시겠어요?" confirm="회원 탈퇴" destructive busy={busy}
          description={'탈퇴하면 이사찜 계정이 삭제되며,\n기존 계정으로 다시 로그인할 수 없어요'}
          onClose={close} onConfirm={withdraw} />
      )}
      {dialog === 'done' && (
        <ActionSheet title="회원 탈퇴 완료" description="이용해 주셔서 감사합니다." confirm="홈으로"
          onClose={home} onCancel={() => BackHandler.exitApp()}
          cancel="앱 종료" onConfirm={Platform.OS === 'android' ? home : undefined} />
      )}
      {dialog === 'error' && (
        <ActionSheet title="변경하지 못했어요" description="잠시 후 다시 시도해 주세요." onClose={close} />
      )}
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  profile: { alignItems: 'center', gap: 12 },
  change: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: '#E9E9E9' },
  label: { fontFamily: 'Pretendard-Medium', lineHeight: 20, fontSize: 15, letterSpacing: -0.15, color: '#444' },
  account: { marginTop: 12 },
  accountActions: { gap: 8, marginTop: 4 },
  accountAction: { minHeight: 52, borderRadius: 99, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E9E9E9' },
  accountActionText: { fontFamily: 'Pretendard-SemiBold', fontSize: 17, lineHeight: 24, letterSpacing: -0.17 },
  logout: { color: '#FF383C' },
});
