import { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { signOut } from '../../auth/signOut';
import type { RootStackParamList } from '../../types/navigation';
import { unregisterFCMToken } from '../../utils/fcm';

export function useLogout() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [leaving, setLeaving] = useState(false);

  const logout = async (params?: RootStackParamList['Login']) => {
    if (leaving) return;
    setLeaving(true);
    await unregisterFCMToken();
    await signOut();
    navigation.reset({ index: 0, routes: [{ name: 'Login', params }] });
  };
  return { leaving, logout };
}
