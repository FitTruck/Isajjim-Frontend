// 글꼴을 지정하지 않은 Text와 TextInput에 Pretendard를 적용한다.
// React 19의 JSX는 defaultProps를 읽지 않아서 컴포넌트를 직접 감싼다.
// 다른 파일이 Text를 가져가기 전에 실행되도록 App.tsx에서 가장 먼저 import해야 한다.
import React, { createContext, useContext } from 'react';
import { Platform, StyleSheet, Text, TextInput } from 'react-native';

type Render = (props: any, ref?: any) => React.ReactNode;

// 앱에서는 굵기마다 글꼴 이름이 다르다. 굵기는 글꼴이 이미 표현하므로 fontWeight는 normal로 되돌린다.
// (Android는 굵은 글꼴에 fontWeight 700을 함께 주면 시스템 글꼴로 바꾼다.)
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

// 바깥 Text가 기본 글꼴을 쓰는지 여부. 바깥 Text가 없으면 null이다.
const OuterUsesDefault = createContext<boolean | null>(null);

function withDefaultFont(render: Render): Render {
  return function DefaultFont(props, ref) {
    const outer = useContext(OuterUsesDefault);
    const { fontFamily, fontWeight } = StyleSheet.flatten(props.style) ?? {};
    const usesDefault = !fontFamily && outer !== false;
    // 안쪽 Text는 바깥 글꼴을 물려받으므로 굵기를 바꿀 때만 글꼴을 다시 정한다.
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
  // 웹 번들은 컴포넌트 파일을 직접 가져가므로, forwardRef 객체의 render를 바꾼다.
  for (const component of [Text, TextInput] as any[]) {
    component.render = withDefaultFont(component.render);
  }
} else {
  // 앱에서는 react-native 모듈이 내보내는 컴포넌트를 바꾼다.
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
