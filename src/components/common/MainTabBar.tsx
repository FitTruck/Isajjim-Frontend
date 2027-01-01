import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../types/navigation';
import { useAuth } from '../../context/AuthContext';
import { useRequireLogin } from '../../hooks/useRequireLogin';
import { ChatRoomsContext, useRoomList } from '../MyChatPage/useChatRooms';
import BottomTabBar, { TabKey } from './BottomTabBar';
import { openTab } from './openTab';

type RouteName = keyof RootStackParamList;

export const tabs: Partial<Record<RouteName, TabKey>> = {
  Main: 'home',
  MyEstimate: 'estimate',
  MyChat: 'chat',
  Settings: 'settings',
  PersonalInfo: 'settings',
  NotificationSettings: 'settings',
};

// 화면이 넘어가도 움직이지 않도록 내비게이터 위에 한 번만 그린다.
export default function MainTabLayout({ route, children }: React.PropsWithChildren<{ route: RouteName }>) {
  const { isAuthenticated } = useAuth();
  const requireLogin = useRequireLogin();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const tab = tabs[route];
  const shown = !!tab;
  const list = useRoomList(shown && (isAuthenticated || route === 'MyChat'), route === 'MyChat');
  const unread = isAuthenticated ? list.visible.reduce((sum, room) => sum + (room.unreadCount ?? 0), 0) : 0;
  const lastTab = useRef<TabKey>('home');
  if (tab) lastTab.current = tab;

  const offset = useRef(new Animated.Value(shown ? 0 : 1)).current;
  useEffect(() => {
    Animated.timing(offset, { toValue: shown ? 0 : 1, duration: 250, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [offset, shown]);

  const select = (next: TabKey) => {
    const open = () => openTab(navigation, next);
    if (next === 'estimate') requireLogin('MyEstimate', open);
    else if (next === 'chat') requireLogin('MyChat', open);
    else open();
  };

  // 웹에서는 화면 밖에 두어도 Tab 키로 들어갈 수 있다.
  const bar = !shown && Platform.OS === 'web' ? null : (
    <Animated.View
      pointerEvents={shown ? 'box-none' : 'none'}
      accessibilityElementsHidden={!shown}
      importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
      aria-hidden={!shown}
      style={[styles.layer, { transform: [{ translateY: offset.interpolate({ inputRange: [0, 1], outputRange: [0, 160] }) }] }]}
    >
      <BottomTabBar activeTab={lastTab.current} onTabPress={select} unread={unread} />
    </Animated.View>
  );
  return <ChatRoomsContext.Provider value={list}>{children}{bar}</ChatRoomsContext.Provider>;
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
});
