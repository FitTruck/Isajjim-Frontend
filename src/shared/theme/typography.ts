import type { TextStyle } from 'react-native';

type Weight = 'Regular' | 'Medium' | 'SemiBold' | 'Bold';

export const font = (fontSize: number, lineHeight: number, weight: Weight = 'Regular', color = '#000'): TextStyle => ({
  fontFamily: `Pretendard-${weight}`, fontSize, lineHeight, letterSpacing: fontSize * -0.01, color,
});
