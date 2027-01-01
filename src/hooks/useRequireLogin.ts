import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { setRedirectPath } from '../auth/tokenStorage';
import { useAuth } from '../context/AuthContext';
import type { RootStackParamList } from '../types/navigation';

/** 로그인했으면 open을 실행한다. 아니면 로그인 화면으로 보내고, 로그인한 뒤 path 화면으로 돌아오게 한다. */
export function useRequireLogin() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { isAuthenticated } = useAuth();
  return (path: keyof RootStackParamList, open: () => void) => {
    if (isAuthenticated) return open();
    setRedirectPath(path);
    navigation.navigate('Login');
  };
}
