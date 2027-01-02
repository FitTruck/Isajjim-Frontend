import React, { useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, type ViewProps } from 'react-native';

export interface KeyboardAvoiderProps extends ViewProps {
  /**
   * 안에서 이미 비워 둔 화면 아래 여백. 키보드 높이에서 이만큼 뺀다.
   * 키보드가 뜬 뒤에 안쪽 여백을 바꾸면 입력줄이 들썩이므로, 여백은 그대로 두고 이 값을 넘긴다.
   */
  bottomInset?: number;
}

/** iOS는 KeyboardAvoider.ios.tsx를 쓴다. */
export default function KeyboardAvoider({ bottomInset = 0, ...props }: KeyboardAvoiderProps) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setShown(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setShown(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return <KeyboardAvoidingView {...props} behavior="padding" enabled={shown} keyboardVerticalOffset={-bottomInset} />;
}
