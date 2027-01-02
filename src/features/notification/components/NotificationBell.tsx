import React, { useCallback, useState } from 'react';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getUnreadNotificationCount } from '../api/notificationApi';
import { useAuth } from '../../../shared/session/AuthContext';
import { setRedirectPath } from '../../../shared/session/tokenStorage';
import type { RootStackParamList } from '../../../shared/navigation/navigation';
import { RoundButton } from '../../../widgets/app-shell/MobileUI';

export function NotificationBell() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { isAuthenticated } = useAuth();
  const [unread, setUnread] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (!isAuthenticated) setUnread(0);
      else {
        getUnreadNotificationCount()
          .then(count => {
            if (active) setUnread(count);
          })
          .catch(() => {});
      }
      return () => {
        active = false;
      };
    }, [isAuthenticated]),
  );
  const open = () => {
    if (isAuthenticated) navigation.navigate('Notifications');
    else {
      setRedirectPath('Notifications');
      navigation.navigate('Login');
    }
  };
  return <RoundButton label={`알림 ${unread}개`} onPress={open} icon="bell" badge={unread} />;
}
