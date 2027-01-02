import { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { signOut } from '../../auth/lib/signOut';
import type { RootStackParamList } from '../../../shared/navigation/navigation';
import { unregisterFCMToken } from '../../notification/lib/fcm';

export function useLogout() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [leaving, setLeaving] = useState(false);

  const logout = async () => {
    if (leaving) return;
    setLeaving(true);
    await unregisterFCMToken();
    await signOut();
    navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
  };
  return { leaving, logout };
}
