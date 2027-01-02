import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** 앱이 화면에 떠 있는지 알려 준다. 앱 전환 화면이나 제어 센터가 덮으면 거짓이다. */
export function useAppActive() {
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => setActive(state === 'active'));
    return () => listener.remove();
  }, []);
  return active;
}
