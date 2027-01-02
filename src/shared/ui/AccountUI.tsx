import React, { ReactNode } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView,
  StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from './Icon';
import { font } from '../theme/typography';

export function Avatar({ name, uri, size, radius = size / 2 }: { name: string; uri?: string | null; size: number; radius?: number }) {
  const shape = { width: size, height: size, borderRadius: radius };
  return (
    <View style={[styles.avatar, shape]}>
      <Text allowFontScaling={false} style={[styles.initial, { fontSize: size * 0.38 }]}>{Array.from(name.trim())[0]}</Text>
      {uri ? <Image source={{ uri }} style={[StyleSheet.absoluteFill, shape]} contentFit="cover" /> : null}
    </View>
  );
}

/** 창의 바탕. 안드로이드는 뒤 화면이 흐려지지 않아, 반투명하면 뒤 글자가 비치므로 흰색으로 채운다. */
function SheetBackground() {
  if (Platform.OS === 'android') return <View style={[styles.background, styles.solid]} />;
  return <BlurView tint="light" intensity={60} style={styles.background}><View style={styles.glass} /></BlurView>;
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
          <SheetBackground />
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <Text style={styles.title}>{title}</Text>
            {!!description && <Text style={styles.description}>{description}</Text>}
            {children}
          </ScrollView>
          <View style={styles.actions}>
            {onConfirm && (
              <TouchableOpacity accessibilityRole="button" disabled={busy} style={styles.action} onPress={onCancel ?? onClose}>
                <Text lineBreakStrategyIOS="hangul-word" style={styles.label}>{cancel}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              accessibilityRole="button"
              disabled={busy || disabled}
              style={[styles.action, destructive ? styles.red : styles.orange, (busy || disabled) && styles.disabled]}
              onPress={onConfirm ?? onClose}
            >
              <Text lineBreakStrategyIOS="hangul-word" style={[styles.label, styles.white]}>{busy ? '처리 중…' : confirm}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export interface MenuItem {
  icon: IconName;
  label: string;
  destructive?: boolean;
  onPress: () => void;
}

export function MenuSheet({ items, onClose }: { items: MenuItem[]; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable accessibilityLabel="닫기" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, styles.menu, { marginBottom: Math.max(insets.bottom, 10) }]}>
          <SheetBackground />
          {items.map(({ icon, label, destructive, onPress }) => (
            <TouchableOpacity key={label} accessibilityRole="button" style={styles.menuItem} onPress={onPress}>
              <Icon name={icon} />
              <Text style={font(17, 24, 'Medium', destructive ? '#FF383C' : '#000')}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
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
    padding: 16, paddingTop: 32, gap: 20, boxShadow: '0 8px 48px rgba(0,0,0,0.20)',
  },
  background: { ...StyleSheet.absoluteFillObject, borderRadius: 40, overflow: 'hidden' },
  solid: { backgroundColor: '#FFF' },
  glass: { flex: 1, backgroundColor: '#FFFFFFB3' },
  content: { gap: 8 },
  title: {
    textAlign: 'center', color: '#000', fontSize: 24, lineHeight: 32,
    letterSpacing: -0.24, fontFamily: 'Pretendard-SemiBold',
  },
  description: {
    textAlign: 'center', color: '#666', fontSize: 17, lineHeight: 24,
    letterSpacing: -0.17, fontFamily: 'Pretendard-Regular',
  },
  actions: { flexDirection: 'row', gap: 8 },
  menu: { padding: 16, paddingTop: 16, gap: 0 },
  menuItem: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8 },
  action: {
    flex: 1, minHeight: 52, paddingHorizontal: 4, borderRadius: 99, backgroundColor: '#00000014',
    alignItems: 'center', justifyContent: 'center',
  },
  label: { textAlign: 'center', fontSize: 17, fontFamily: 'Pretendard-SemiBold', lineHeight: 24, letterSpacing: -0.17 },
  disabled: { opacity: 0.5 },
  white: { color: '#FFF' },
  red: { backgroundColor: '#FF383C' },
  orange: { backgroundColor: '#FF480E' },
});
