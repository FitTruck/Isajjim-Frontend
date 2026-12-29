import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView } from 'expo-glass-effect';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { liquidGlass } from './liquidGlass';
import { brand, useStartEstimate } from './MobileUI';

const tabs = [
  {key: 'home', label: '홈', icon: require('../../../assets/figma/75d43979f5aacf88.svg'), selected: require('../../../assets/figma/50ce51780b708131.svg')},
  {key: 'estimate', label: '내역', icon: require('../../../assets/figma/8892373edfddeded.svg'), selected: null},
  {key: 'chat', label: '채팅', icon: require('../../../assets/figma/d0ab8e2f4c7ee98a.svg'), selected: require('../../../assets/figma/afedc394f063c3b2.svg')},
  {key: 'settings', label: '마이', icon: require('../../../assets/figma/712e025b63764e36.svg'), selected: require('../../../assets/figma/65272ba9fc62b2f4.svg')},
] as const;

export type TabKey = typeof tabs[number]['key'] | 'partner';

interface Props {
  activeTab?: TabKey;
  unread?: number;
  onTabPress?: (tab: TabKey) => void;
}

const tabList = Platform.OS === 'web' ? 'tablist' : 'tabbar';

export default function BottomTabBar({ activeTab = 'home', unread = 0, onTabPress }: Props) {
  const {bottom} = useSafeAreaInsets();
  const startEstimate = useStartEstimate();
  const items = tabs.map(({key, label, icon, selected}) => {
    const active = activeTab === key;
    const badge = key === 'chat' && unread > 0;
    return (
      <Pressable accessibilityRole="tab" accessibilityState={{selected: active}} key={key}
        accessibilityLabel={badge ? `채팅, 안 읽은 메시지 ${unread}개` : label}
        onPress={() => !active && onTabPress?.(key)} style={[styles.item, active && styles.active]}>
        <View>
          <Image source={active && selected ? selected : icon} style={styles.icon}
            tintColor={active && !selected ? brand : undefined} />
          {badge && <View style={styles.badge}><Text style={styles.count}>{unread > 99 ? '99+' : unread}</Text></View>}
        </View>
        <Text style={[styles.label, active && styles.highlight]}>{label}</Text>
      </Pressable>
    );
  });
  return (
    <View pointerEvents="box-none" style={[styles.bar, {bottom: Math.max(bottom, 16)}]}>
      {liquidGlass
        ? <GlassView accessibilityRole={tabList} colorScheme="light" style={styles.tabs}>{items}</GlassView>
        : <BlurView accessibilityRole={tabList} tint="light" intensity={42} style={[styles.tabs, styles.blur]}>{items}</BlurView>}
      <Pressable accessibilityRole="button" accessibilityLabel="이삿짐 촬영" onPress={startEstimate}
        style={({pressed}) => [styles.scan, pressed && {opacity: 0.8}]}>
        <Image source={require('../../../assets/figma/2719e668297488eb.svg')} style={{width: 32, height: 32}} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', zIndex: 10, width: '100%', maxWidth: 540, alignSelf: 'center', paddingHorizontal: 16, flexDirection: 'row', gap: 12, alignItems: 'center' },
  tabs: { flex: 1, flexDirection: 'row', padding: 4, borderRadius: 100 },
  blur: { backgroundColor: 'rgba(250,250,250,0.8)', borderWidth: 0.5, borderColor: '#d8d8d8', overflow: 'hidden', boxShadow: '0 8px 15px #00000008' },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 54, borderRadius: 99 },
  active: { backgroundColor: 'rgba(0,0,0,0.075)' },
  icon: { width: 28, height: 28 },
  badge: { position: 'absolute', top: -4, left: 17, height: 18, minWidth: 18, paddingHorizontal: 4, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: brand },
  count: { fontFamily: 'Pretendard-SemiBold', color: 'white', fontSize: 11, lineHeight: 14 },
  label: { fontFamily: 'Pretendard-Medium', color: 'black', fontSize: 12, lineHeight: 14, letterSpacing: -0.12 },
  highlight: { color: brand },
  scan: { width: 62, height: 62, backgroundColor: brand, borderRadius: 99, alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 4px #ff9568 inset, 0 -2px 4px #ff784b inset' },
});
