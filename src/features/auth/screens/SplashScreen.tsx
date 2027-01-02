import React, { useEffect } from 'react';
import { BrandMark } from '../../../shared/ui/Brand';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NavigationProp, useNavigation, useIsFocused } from '@react-navigation/native';
import { takeStartState } from '../../../shared/navigation/navigationRef';
import { RootStackParamList } from '../../../shared/navigation/navigation';

export default function SplashPage() {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const isFocused = useIsFocused();

  useEffect(() => {
    if (!isFocused) return;
    const timer = setTimeout(() => {
      navigation.reset(takeStartState());
    }, 1000);
    return () => clearTimeout(timer);
  }, [navigation, isFocused]);

  return <SplashLogo />;
}

export function SplashLogo() {
  return (
    <SafeAreaView accessibilityLabel="이사찜" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }}>
      <BrandMark />
    </SafeAreaView>
  );
}
