import React, { createContext, useContext } from 'react';
import { Platform, StyleSheet, Text, TextInput } from 'react-native';

type Render = (props: any, ref?: any) => React.ReactNode;

const pretendard = (fontFamily: string) => ({ fontFamily, fontWeight: 'normal' as const });
const FONTS: Record<string, ReturnType<typeof pretendard>> = StyleSheet.create({
  100: pretendard('Pretendard-Thin'),
  200: pretendard('Pretendard-ExtraLight'),
  300: pretendard('Pretendard-Light'),
  400: pretendard('Pretendard-Regular'),
  500: pretendard('Pretendard-Medium'),
  600: pretendard('Pretendard-SemiBold'),
  700: pretendard('Pretendard-Bold'),
  800: pretendard('Pretendard-ExtraBold'),
  900: pretendard('Pretendard-Black'),
  normal: pretendard('Pretendard-Regular'),
  bold: pretendard('Pretendard-Bold'),
});

const OuterUsesDefault = createContext<boolean | null>(null);

function withDefaultFont(render: Render): Render {
  return function DefaultFont(props, ref) {
    const outer = useContext(OuterUsesDefault);
    const { fontFamily, fontWeight } = StyleSheet.flatten(props.style) ?? {};
    const usesDefault = !fontFamily && outer !== false;
    const font = usesDefault && (outer === null || fontWeight)
      ? FONTS[fontWeight ?? 'normal'] ?? FONTS.normal
      : null;
    return (
      <OuterUsesDefault.Provider value={usesDefault}>
        {render(font ? { ...props, style: [props.style, font] } : props, ref)}
      </OuterUsesDefault.Provider>
    );
  };
}

if (Platform.OS === 'web') {
  for (const component of [Text, TextInput] as any[]) {
    component.render = withDefaultFont(component.render);
  }
} else {
  const ReactNative = require('react-native');
  for (const name of ['Text', 'TextInput']) {
    const Original = ReactNative[name];
    const value = Object.assign(withDefaultFont(props => <Original {...props} />), {
      displayName: name,
      State: Original.State,
    });
    Object.defineProperty(ReactNative, name, { configurable: true, enumerable: true, value });
  }
}
