import React from 'react';
import { Pressable, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { font } from '../../shared/theme/typography';
import type { truckPage } from './truckPage';

const chevron = require('../../../assets/figma/6fb48191d15a671b.svg');

interface Props {
  page: ReturnType<typeof truckPage>;
  onTurn: (index: number) => void;
  captionStyle: StyleProp<ViewStyle>;
}

/** 트럭이 여러 대일 때 몇 번째인지 알려 주고, 이전과 다음 트럭으로 넘기는 버튼을 둔다. */
export default function TruckTurner({ page: { index, previous, next, caption }, onTurn, captionStyle }: Props) {
  return (
    <>
      {!!caption && (
        <View pointerEvents="none" style={[styles.caption, captionStyle]}>
          <Text aria-live="polite" style={font(13, 18, 'Regular', '#666')}>
            {caption}
          </Text>
        </View>
      )}
      {previous && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="이전 트럭 보기"
          hitSlop={6}
          style={[styles.button, { left: 6 }]}
          onPress={() => onTurn(index - 1)}
        >
          <Image source={chevron} style={styles.icon} />
        </Pressable>
      )}
      {next && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="다음 트럭 보기"
          hitSlop={6}
          style={[styles.button, { right: 6 }]}
          onPress={() => onTurn(index + 1)}
        >
          <Image source={chevron} style={[styles.icon, { transform: [{ rotate: '180deg' }] }]} />
        </Pressable>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  caption: { position: 'absolute' },
  button: {
    position: 'absolute',
    top: '50%',
    marginTop: -16,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0000000D',
  },
  icon: { width: 20, height: 20 },
});
