import React, { ReactNode } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView,
  StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackParamList } from '../../types/navigation';
import BottomTabBar, { TabKey } from './BottomTabBar';

export function AccountTabs({ active = 'settings' }: { active?: 'chat' | 'settings' }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const navigate = (tab: TabKey) => {
    switch (tab) {
      case 'home': navigation.navigate('Main'); break;
      case 'partner': navigation.navigate('PartnerSearch'); break;
      case 'estimate': navigation.navigate('MyEstimate'); break;
      case 'settings': navigation.navigate('Settings'); break;
      case 'chat': navigation.navigate('MyChat'); break;
    }
  };
  return <BottomTabBar activeTab={active} onTabPress={navigate} />;
}

export function Avatar({ name, uri, size }: { name: string; uri?: string | null; size: number }) {
  const shape = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[styles.avatar, shape]}>
      <Text style={[styles.initial, { fontSize: size * 0.38 }]}>{Array.from(name.trim())[0]}</Text>
      {uri ? <Image source={{ uri }} style={[StyleSheet.absoluteFill, shape]} contentFit="cover" /> : null}
    </View>
  );
}

interface SheetProps {
  title: string;
  description?: string;
  confirm?: string;
  cancel?: string;
  destructive?: boolean;
  busy?: boolean;
  disabled?: boolean;
  onClose: () => void;
  onCancel?: () => void;
  onConfirm?: () => void;
  children?: ReactNode;
}

export function ActionSheet({
  title, description, confirm = '확인', cancel = '취소', destructive,
  busy, disabled, onClose, onCancel, onConfirm, children,
}: SheetProps) {
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent animationType="fade" onRequestClose={busy ? undefined : onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable accessibilityLabel="닫기" disabled={busy} style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { marginBottom: Math.max(insets.bottom, 10) }]}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <Text style={styles.title}>{title}</Text>
            {!!description && <Text style={styles.description}>{description}</Text>}
            {children}
          </ScrollView>
          <View style={styles.actions}>
            {onConfirm && (
              <TouchableOpacity accessibilityRole="button" disabled={busy} style={styles.action} onPress={onCancel ?? onClose}>
                <Text style={styles.label}>{cancel}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              accessibilityRole="button"
              disabled={busy || disabled}
              style={[styles.action, destructive ? styles.red : styles.orange, (busy || disabled) && styles.disabled]}
              onPress={onConfirm ?? onClose}
            >
              <Text style={[styles.label, styles.white]}>{busy ? '처리 중…' : confirm}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: '#FFE9E1' },
  initial: { color: '#C43800', fontFamily: 'Pretendard-SemiBold' },
  overlay: {
    flex: 1, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 10,
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  sheet: {
    width: '100%', maxWidth: 460, maxHeight: '90%', borderRadius: 40,
    padding: 16, paddingTop: 32, gap: 20, backgroundColor: 'rgba(250,250,250,0.98)',
    boxShadow: '0 8px 48px rgba(0,0,0,0.20)',
  },
  content: { gap: 8 },
  title: {
    textAlign: 'center', color: '#000', fontSize: 24, lineHeight: 32,
    letterSpacing: -0.24, fontFamily: 'Pretendard-SemiBold',
  },
  description: {
    textAlign: 'center', color: '#666', fontSize: 16, lineHeight: 24,
    letterSpacing: -0.16, fontFamily: 'Pretendard-Regular',
  },
  actions: { flexDirection: 'row', gap: 8 },
  action: {
    flex: 1, minHeight: 52, borderRadius: 99, backgroundColor: '#E9E9E9',
    alignItems: 'center', justifyContent: 'center',
  },
  label: { fontSize: 17, fontFamily: 'Pretendard-SemiBold', lineHeight: 24, letterSpacing: -0.17 },
  disabled: { opacity: 0.5 },
  white: { color: '#FFF' },
  red: { backgroundColor: '#FF383C' },
  orange: { backgroundColor: '#FF480E' },
});
