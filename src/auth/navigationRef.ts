import { createRef } from 'react';
import { NavigationContainerRef } from '@react-navigation/native';
import { RootStackParamList } from '../types/navigation';
import { setRedirectPath } from './tokenStorage';

export const navigationRef = createRef<NavigationContainerRef<RootStackParamList>>();

export const navigateTo = (name: keyof RootStackParamList, params?: any) => {
  if (navigationRef.current?.isReady()) {
    navigationRef.current.navigate(name as any, params);
  }
};

export const resetToLogin = () => {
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
