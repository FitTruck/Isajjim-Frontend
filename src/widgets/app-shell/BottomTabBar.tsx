import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tabHaptic } from '../../shared/lib/haptics';
import { GlassTabBar } from './GlassTabBar';
import { brand, useStartEstimate } from './MobileUI';
import { useReduceMotion } from '../../shared/hooks/useReduceMotion';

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

const PADDING = 4;
const useNativeDriver = Platform.OS !== 'web';

/** 선택한 메뉴로 물방울처럼 늘어났다가 돌아오며 미끄러지는 배경 */
function ActivePill({ index, width }: { index: number; width: number }) {
  const reduceMotion = useReduceMotion();
  const lead = useRef(new Animated.Value(index)).current;
  const trail = useRef(new Animated.Value(index)).current;
  useEffect(() => {
    if (reduceMotion) {
      lead.setValue(index);
      trail.setValue(index);
      return;
    }
    // 앞쪽이 먼저 가고 뒤쪽이 따라오면서 벌어진 만큼 늘어난다.
    const move = Animated.parallel([
      Animated.spring(lead, { toValue: index, stiffness: 320, damping: 27, mass: 1, useNativeDriver }),
      Animated.spring(trail, { toValue: index, stiffness: 190, damping: 24, mass: 1, useNativeDriver }),
    ]);
    move.start();
    return () => move.stop();
  }, [index, lead, trail, reduceMotion]);

  const gap = Animated.subtract(lead, trail);
  const stretch = (outputRange: number[]) => gap.interpolate({ inputRange: [-1, 0, 1], outputRange, extrapolate: 'clamp' });
  return (
    <Animated.View pointerEvents="none" style={[styles.pill, { width, transform: [
      { translateX: Animated.multiply(Animated.add(lead, trail), width / 2) },
      { scaleX: stretch([1.6, 1, 1.6]) },
      { scaleY: stretch([0.8, 1, 0.8]) },
    ] }]} />
  );
}

const tabList = Platform.OS === 'ios' ? 'tabbar' : 'tablist';

export default function BottomTabBar({ activeTab = 'home', unread = 0, onTabPress }: Props) {
  const {bottom} = useSafeAreaInsets();
  const startEstimate = useStartEstimate();
  const [barWidth, setBarWidth] = useState(0);
  const index = tabs.findIndex(({key}) => key === activeTab);
  const pill = barWidth > 0 && index >= 0 && <ActivePill index={index} width={(barWidth - 2 * PADDING) / tabs.length} />;
  const count = unread > 99 ? '99+' : `${unread}`;
  const labelOf = (key: TabKey, label: string) =>
    key === 'chat' && unread > 0 ? `채팅, 안 읽은 메시지 ${unread}개` : label;
  const select = (key: TabKey) => {
    if (key === activeTab) return;
    tabHaptic();
    onTabPress?.(key);
  };
  const items = tabs.map(({key, label, icon, selected}) => {
    const active = activeTab === key;
    const badge = key === 'chat' && unread > 0;
    return (
      <Pressable accessibilityRole="tab" accessibilityState={{selected: active}} key={key}
        accessibilityLabel={labelOf(key, label)}
        onPress={() => select(key)} style={styles.item}>
        <View>
          <Image source={active && selected ? selected : icon} style={styles.icon}
            tintColor={active && !selected ? brand : undefined} />
          {badge && <View style={styles.badge}><Text style={styles.count}>{count}</Text></View>}
        </View>
        <Text style={[styles.label, active && styles.highlight]}>{label}</Text>
      </Pressable>
    );
  });
  return (
    <View pointerEvents="box-none" style={[styles.bar, {bottom: Math.max(bottom, 16)}]}>
      <View style={{flex: 1}} onLayout={({nativeEvent}) => setBarWidth(nativeEvent.layout.width)}>
        {GlassTabBar
          ? <GlassTabBar style={styles.glass} tint={brand} selectedIndex={index}
              tabs={tabs.map(({key, label}) => ({
                title: label, icon: `tab-${key}`, label: labelOf(key, label),
                badge: key === 'chat' && unread > 0 ? count : undefined,
              }))}
              onSelectTab={({nativeEvent}) => select(tabs[nativeEvent.index].key)} />
          : <BlurView accessibilityRole={tabList} tint="light" intensity={42} style={[styles.tabs, styles.blur]}>{pill}{items}</BlurView>}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="이삿짐 촬영" onPress={startEstimate}
        style={({pressed}) => [styles.scan, pressed && {opacity: 0.8}]}>
        <Image source={require('../../../assets/figma/2719e668297488eb.svg')} style={{width: 32, height: 32}} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', zIndex: 10, width: '100%', maxWidth: 540, alignSelf: 'center', paddingHorizontal: 16, flexDirection: 'row', gap: 12, alignItems: 'center' },
  glass: { height: 62 },
  tabs: { flexDirection: 'row', padding: PADDING, borderRadius: 100 },
  blur: { backgroundColor: 'rgba(250,250,250,0.8)', borderWidth: 0.5, borderColor: '#d8d8d8', overflow: 'hidden', boxShadow: '0 8px 15px #00000008' },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 54, borderRadius: 99 },
  pill: { position: 'absolute', top: PADDING, bottom: PADDING, left: PADDING, borderRadius: 99, backgroundColor: 'rgba(0,0,0,0.075)' },
  icon: { width: 28, height: 28 },
  badge: { position: 'absolute', top: -4, left: 17, height: 18, minWidth: 18, paddingHorizontal: 4, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: brand },
  count: { fontFamily: 'Pretendard-SemiBold', color: 'white', fontSize: 11, lineHeight: 14 },
  label: { fontFamily: 'Pretendard-Medium', color: 'black', fontSize: 12, lineHeight: 14, letterSpacing: -0.12 },
  highlight: { color: brand },
  scan: { width: 62, height: 62, backgroundColor: brand, borderRadius: 99, alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 4px #ff9568 inset, 0 -2px 4px #ff784b inset' },
});
