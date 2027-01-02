import React, { createContext, useContext } from 'react';
import { Platform, StyleSheet, Text, TextInput } from 'react-native';

type Render = (props: any, ref?: any) => React.ReactNode;

const pretendard = (fontFamily: string) => ({ fontFamily, fontWeight: 'normal' as const });
const FONTS: Record<string, ReturnType<typeof pretendard>> = StyleSheet.create({
  400: pretendard('Pretendard-Regular'),
  500: pretendard('Pretendard-Medium'),
  600: pretendard('Pretendard-SemiBold'),
  700: pretendard('Pretendard-Bold'),
  800: pretendard('Pretendard-Bold'),
  900: pretendard('Pretendard-Bold'),
  normal: pretendard('Pretendard-Regular'),
  bold: pretendard('Pretendard-Bold'),
});

// iOS 일반 글자 크기의 최대 배율은 약 1.35다. 그보다 커지면 하단 탭과 높이가 고정된 버튼에서 글자가 넘친다.
const MAX_FONT_SCALE = 1.4;

// iOS는 따로 정하지 않으면 한글 단어 중간에서도 줄을 바꾼다.
const NATIVE_TEXT = { maxFontSizeMultiplier: MAX_FONT_SCALE, lineBreakStrategyIOS: 'hangul-word' };

const OuterUsesDefault = createContext<boolean | null>(null);

function withDefaultFont(render: Render): Render {
  return function DefaultFont(props, ref) {
    const outer = useContext(OuterUsesDefault);
    const { fontFamily, fontWeight } = StyleSheet.flatten(props.style) ?? {};
    const usesDefault = !fontFamily && outer !== false;
    const font = usesDefault && (outer === null || fontWeight)
      ? FONTS[fontWeight ?? 'normal'] ?? FONTS.normal
      : null;
    const limited = outer === null && Platform.OS !== 'web' ? { ...NATIVE_TEXT, ...props } : props;
    return (
      <OuterUsesDefault.Provider value={usesDefault}>
        {render(font ? { ...limited, style: [props.style, font] } : limited, ref)}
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
