import React, { useEffect } from 'react';
import { Dimensions, Keyboard, type KeyboardMetrics } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { KeyboardAvoiderProps } from './KeyboardAvoider';

/** iOS 키보드가 움직이는 곡선에 가까운 값 */
const KEYBOARD_EASING = Easing.bezier(0.38, 0.7, 0.125, 1);

/** 화면을 실제로 가리는 높이. 외장 키보드를 쓰면 키보드 일부가 화면 밖에 있을 수 있다. */
function coveredHeight({ screenY, height }: KeyboardMetrics) {
  // '교차 페이드' 설정을 켜면 위치가 0으로 온다.
  return screenY > 0 ? Math.max(0, Dimensions.get('screen').height - screenY) : height;
}

/**
 * 키보드가 움직이기 시작할 때 함께 움직인다. 화면 맨 아래까지 닿는 화면에서만 쓴다.
 * Reanimated가 있으면 LayoutAnimation이 동작하지 않아, KeyboardAvoidingView로는 입력줄이 한 번에 뛴다.
 * useAnimatedKeyboard는 iOS 27에서 키보드가 다 뜬 뒤에야 높이를 알려 줘서 쓰지 않는다.
 */
export default function KeyboardAvoider({ bottomInset = 0, style, ...props }: KeyboardAvoiderProps) {
  const height = useSharedValue(0);
  useEffect(() => {
    const opened = Keyboard.metrics();
    if (opened) height.value = coveredHeight(opened);
    let opening = false;
    const moveTo = (value: number, duration: number) => {
      // '동작 줄이기'를 켜도 키보드는 미끄러지므로 함께 움직인다.
      height.value = withTiming(value, { duration, easing: KEYBOARD_EASING, reduceMotion: ReduceMotion.Never });
    };
    const show = Keyboard.addListener('keyboardWillShow', ({ endCoordinates, duration }) => {
      opening = true;
      moveTo(coveredHeight(endCoordinates), duration);
    });
    const hide = Keyboard.addListener('keyboardWillHide', ({ duration }) => {
      opening = false;
      moveTo(0, duration);
    });
    // 키보드가 내려가는 중에 열린 화면은 keyboardWillHide를 받지 못한다.
    const hidden = Keyboard.addListener('keyboardDidHide', () => {
      if (!opening) moveTo(0, 0);
    });
    return () => {
      show.remove();
      hide.remove();
      hidden.remove();
    };
  }, [height]);
  const padding = useAnimatedStyle(() => ({ paddingBottom: Math.max(0, height.value - bottomInset) }));
  return <Animated.View {...props} style={[style, padding]} />;
}
