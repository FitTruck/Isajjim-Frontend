import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { liquidGlass } from './liquidGlass';

interface Props {
  /** 화면 배경색. #rrggbb */
  color: string;
  /** 글래스를 쓰지 않을 때 흐림 효과 위에 덮는 배경색의 불투명도. 두 자리 16진수 */
  veil: string;
  height?: number;
}

/**
 * 내용이 밑으로 지나가는 헤더의 배경. 글래스 버튼 뒤에 흐림 판을 겹치면 글래스 효과를 가리므로,
 * 글래스를 쓰는 기기에서는 화면 배경색이 아래로 갈수록 옅어지게만 해서 글자를 읽을 수 있게 한다.
 */
export default function HeaderBackdrop({ color, veil, height }: Props) {
  const area = [styles.area, height === undefined ? styles.fill : { height }];
  return (
    <View pointerEvents="none" style={area}>
      {liquidGlass ? (
        <LinearGradient
          colors={[color, `${color}e6`, `${color}00`]}
          locations={[0, 0.7, 1]}
          style={[StyleSheet.absoluteFill, styles.fade]}
        />
      ) : (
        <BlurView tint="light" intensity={28} style={[StyleSheet.absoluteFill, { backgroundColor: color + veil }]} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  area: { position: 'absolute', top: 0, left: 0, right: 0 },
  fill: { bottom: 0 },
  fade: { bottom: -16 },
});
