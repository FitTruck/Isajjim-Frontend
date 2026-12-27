import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GlassView } from 'expo-glass-effect';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { readHiddenRooms, filterRooms } from '../MyChatPage/roomList';
import { getRooms } from '../../api/chatApi';
import { useAuth } from '../../context/AuthContext';
import { setRedirectPath } from '../../auth/tokenStorage';
import type { RootStackParamList } from '../../types/navigation';
import { liquidGlass } from './liquidGlass';
import { openTab } from './openTab';
import { color } from '../../theme/tokens';

export const brand = color.brand;
const glass = ['#fff', '#eee', '#f6f6f6', '#fff'] as const;
const orange = ['#ff845b', '#ff480e', '#ff480e', '#ff6535'] as const;
const icons = {
  back: require('../../../assets/figma/6fb48191d15a671b.svg'),
  close: require('../../../assets/figma/ed1889364550a74a.svg'),
  more: require('../../../assets/figma/e54a007bdbd43896.svg'),
  bell: require('../../../assets/figma/bell.svg'),
};

export function useStartEstimate() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { isAuthenticated } = useAuth();
  return () => {
    if (isAuthenticated) navigation.navigate('Upload');
    else {
      setRedirectPath('Upload');
      navigation.navigate('Login');
    }
  };
}

interface ButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  icon?: React.ReactNode;
  radius?: number;
  height?: number;
}

export function PrimaryButton({label, onPress, disabled = false, icon, radius = 99, height = 52}: ButtonProps) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} onPress={onPress}
      disabled={disabled} style={({pressed}) => [styles.primary, { borderRadius: radius }, pressed && styles.dim]}>
      <LinearGradient colors={disabled ? glass : orange} locations={[0, 0.12, 0.81, 1]}
        style={[styles.buttonFace, { minHeight: height, borderRadius: radius }, disabled && styles.edge]}>
        {icon}
        <Text style={[styles.buttonLabel, disabled && styles.disabled]}>{label}</Text>
      </LinearGradient>
    </Pressable>
  );
}

interface RoundButtonProps {
  label: string;
  onPress: () => void;
  icon: keyof typeof icons;
  size?: number;
  badge?: number;
}

export function RoundButton({label, onPress, icon, size = 48, badge = 0}: RoundButtonProps) {
  const image = <Image source={icons[icon]} style={icon === 'bell' ? {width: 18, height: 19.5} : {width: 24, height: 24}} />;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4}
      // 부모가 흐려지면 글래스 효과가 깨진다. 누름 표시는 isInteractive가 대신한다.
      style={({pressed}) => [{ width: size, height: size }, !liquidGlass && [styles.round, pressed && styles.dim]]}>
      {liquidGlass
        ? <GlassView isInteractive colorScheme="light" style={styles.roundFace}>{image}</GlassView>
        : <LinearGradient colors={glass} locations={[0, 0.23, 0.68, 1]} style={[styles.roundFace, styles.edge]}>{image}</LinearGradient>}
      {badge > 0 && <View style={styles.badge}><Text style={styles.count}>{badge > 99 ? '99+' : badge}</Text></View>}
    </Pressable>
  );
}

export function NotificationBell() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { isAuthenticated } = useAuth();
  const [unread, setUnread] = useState(0);
  useFocusEffect(useCallback(() => {
    let active = true;
    if (!isAuthenticated) setUnread(0);
    else {
      Promise.all([getRooms(), readHiddenRooms()]).then(([rooms, hidden]) => {
        if (active) setUnread(filterRooms(rooms, hidden).reduce((n, room) => n + (room.unreadCount || 0), 0));
      }).catch(() => { });
    }
    return () => { active = false; };
  }, [isAuthenticated]));
  const open = () => {
    if (isAuthenticated) openTab(navigation, 'chat');
    else {
      setRedirectPath('MyChat');
      navigation.navigate('Login');
    }
  };
  return <RoundButton label={`채팅 알림 ${unread}개`} onPress={open} icon="bell" badge={unread} />;
}

interface HeaderProps {
  title: string;
  onBack: () => void;
  onClose?: () => void;
  step?: number;
}

export function MobileHeader({ title, onBack, onClose, step }: HeaderProps) {
  return (
    <View style={styles.header}>
      <RoundButton label="뒤로 가기" onPress={onBack} icon="back" />
      <View style={styles.center}>
        <Text accessibilityRole="header" style={styles.title} numberOfLines={1} adjustsFontSizeToFit>{title}</Text>
        {step != null && (
          <View accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: 6, now: step }} style={styles.steps}>
            {[1,2,3,4,5,6].map(n => <View key={n} style={[styles.step, step === n && styles.current]} />)}
          </View>
        )}
      </View>
      {onClose ? <RoundButton label="닫기" onPress={onClose} icon="close" /> : <View style={{ width: 48 }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  primary: { width: '100%' },
  dim: { opacity: 0.68 },
  buttonFace: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 12 },
  buttonLabel: { fontFamily: 'Pretendard-SemiBold', fontSize: 17, lineHeight: 24, letterSpacing: -0.17, color: 'white', textAlign: 'center', flexShrink: 1 },
  disabled: { color: '#888' },
  edge: { borderColor: '#ddd', borderWidth: 0.5 },
  round: { borderRadius: 99, boxShadow: '0 6px 14px rgba(0,0,0,0.03)' },
  roundFace: { flex: 1, borderRadius: 99, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -6, right: -6, height: 24, minWidth: 24, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, borderRadius: 16, backgroundColor: brand },
  count: { color: 'white', fontFamily: 'Pretendard-SemiBold', fontSize: 14, lineHeight: 16 },
  header: { height: 72, paddingHorizontal: 16, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  center: { flex: 1, alignItems: 'center', gap: 6, paddingHorizontal: 8 },
  title: { fontFamily: 'Pretendard-SemiBold', color: '#000', fontSize: 18, lineHeight: 26, letterSpacing: -0.18 },
  steps: { width: '100%', maxWidth: 160, flexDirection: 'row', gap: 4 },
  step: { height: 4, flex: 1, borderRadius: 4, backgroundColor: '#eaeaea' },
  current: { backgroundColor: '#000' },
});
