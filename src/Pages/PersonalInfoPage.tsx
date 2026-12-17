import React, { useState } from 'react';
import {
  ActivityIndicator, BackHandler, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';
import api from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';
import { ActionSheet, Avatar } from '../components/common/AccountUI';
import { Section, SettingsScreen, Row } from '../components/SettingsPage/SettingsUI';
import { useProfile, uploadProfileImage } from '../components/SettingsPage/profile';

type Props = NativeStackScreenProps<RootStackParamList, 'PersonalInfo'>;
type Dialog = 'name' | 'photo' | 'phone' | 'account' | 'withdraw' | 'done' | 'error';

export default function PersonalInfoPage({ navigation }: Props) {
  const { profile, account, error, reload } = useProfile();
  const { logout } = useAuth();
  const [dialog, setDialog] = useState<Dialog>();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const close = () => setDialog(undefined);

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
    close();
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8,
      });
      if (!result.canceled) await save(() => uploadProfileImage(result.assets[0]));
    } catch {
      setDialog('error');
    }
  };

  const withdraw = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await api.delete('/api/v1/users/withdrawal');
      logout();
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
          <TextInput value={name} onChangeText={setName} style={styles.input}
            autoFocus maxLength={50} accessibilityLabel="이름" placeholder="이름" />
        </ActionSheet>
      )}
      {dialog === 'photo' && (
        <ActionSheet title="프로필 사진" confirm="사진 선택" onClose={close} busy={busy} onConfirm={pickPhoto}>
          <TouchableOpacity accessibilityRole="button" style={styles.remove} disabled={busy}
            onPress={() => save(() => api.delete('/api/v1/users/profile-image'))}>
            <Text style={styles.removeLabel}>기본 이미지로 변경</Text>
          </TouchableOpacity>
        </ActionSheet>
      )}
      {dialog === 'phone' && (
        <ActionSheet title="휴대전화 번호" description="연결된 소셜 계정의 설정에서 휴대전화 번호를 확인해 주세요." onClose={close} />
      )}
      {dialog === 'account' && (
        <ActionSheet title="로그인 계정" description={accountLabel} onClose={close} />
      )}
      {dialog === 'withdraw' && (
        <ActionSheet title="정말 탈퇴하시겠어요?" confirm="회원 탈퇴" destructive busy={busy}
          description={'탈퇴하면 이삿찜 계정이 삭제되며,\n기존 계정으로 다시 로그인할 수 없어요'}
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
  input: { fontFamily: 'Pretendard-Regular', fontSize: 17, padding: 12, borderRadius: 12, backgroundColor: '#FFF' },
  remove: { alignItems: 'center', paddingVertical: 12 },
  removeLabel: { color: '#FF383C', fontFamily: 'Pretendard-Medium', fontSize: 16 },
});
