import { createRef } from 'react';
import { NavigationContainerRef } from '@react-navigation/native';
import { RootStackParamList } from '../types/navigation';
import { getAccessToken, setRedirectPath } from './tokenStorage';

export const navigationRef = createRef<NavigationContainerRef<RootStackParamList>>();

type ChatRoomParams = RootStackParamList['ChatRoom'];
type StartState = {
  index: number;
  routes: ({ name: 'Main' } | { name: 'ChatRoom'; params: ChatRoomParams })[];
};

let pendingChatRoom: ChatRoomParams | null = null;

// 스플래시가 끝날 때 화면 기록을 초기화하므로, 그 전에 온 요청은 takeStartState가 처리한다.
export const openChatRoom = (params: ChatRoomParams) => {
  const navigation = navigationRef.current;
  if (navigation?.isReady() && navigation.getCurrentRoute()?.name !== 'Splash') {
    navigation.navigate('ChatRoom', params);
  } else {
    pendingChatRoom = params;
  }
};

export const takeStartState = (): StartState => {
  const params = pendingChatRoom;
  pendingChatRoom = null;
  if (!params || !getAccessToken()) return { index: 0, routes: [{ name: 'Main' }] };
  return { index: 1, routes: [{ name: 'Main' }, { name: 'ChatRoom', params }] };
};

export const resetToLogin = () => {
  pendingChatRoom = null;
  if (navigationRef.current?.isReady()) {
    const currentRoute = navigationRef.current.getCurrentRoute();
    if (currentRoute) {
      setRedirectPath(currentRoute.name);
    }
    navigationRef.current.reset({
      index: 0,
      routes: [{ name: 'Login' }],
    });
  }
};
