import { createRef } from 'react';
import { NavigationContainerRef } from '@react-navigation/native';
import { RootStackParamList } from '../types/navigation';
import { getAccessToken, setRedirectPath } from './tokenStorage';

export const navigationRef = createRef<NavigationContainerRef<RootStackParamList>>();

type PushedRoute =
  | { name: 'ChatRoom'; params: RootStackParamList['ChatRoom'] }
  | { name: 'EstimateDetail'; params: RootStackParamList['EstimateDetail'] };
type StartState = { index: number; routes: ({ name: 'Main' } | PushedRoute)[] };

let pendingRoute: PushedRoute | null = null;

// 스플래시가 끝날 때 화면 기록을 초기화하므로, 그 전에 온 요청은 takeStartState가 처리한다.
export const openRoute = (route: PushedRoute) => {
  const navigation = navigationRef.current;
  if (!navigation?.isReady() || navigation.getCurrentRoute()?.name === 'Splash') pendingRoute = route;
  else if (route.name === 'ChatRoom') navigation.navigate('ChatRoom', route.params);
  else navigation.navigate('EstimateDetail', route.params);
};

export const takeStartState = (): StartState => {
  const route = pendingRoute;
  pendingRoute = null;
  if (!route || !getAccessToken()) return { index: 0, routes: [{ name: 'Main' }] };
  return { index: 1, routes: [{ name: 'Main' }, route] };
};

export const resetToLogin = () => {
  pendingRoute = null;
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
