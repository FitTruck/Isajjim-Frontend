import { useEffect } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { closeLoginBrowser } from '../lib/closeLoginBrowser';
import type { RootStackParamList } from '../../../shared/navigation/navigation';

export default function AuthFailedPage({ navigation }: NativeStackScreenProps<RootStackParamList, 'AuthFailed'>) {
  useEffect(() => {
    void closeLoginBrowser().then(() => {
      navigation.reset({ index: 0, routes: [{ name: 'Login', params: { failed: true } }] });
    });
  }, [navigation]);

  return null;
}
