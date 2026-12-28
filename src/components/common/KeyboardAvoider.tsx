import React, { useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ViewProps } from 'react-native';

export default function KeyboardAvoider(props: ViewProps) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setShown(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setShown(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return <KeyboardAvoidingView {...props} behavior="padding" enabled={Platform.OS === 'ios' || shown} />;
}
