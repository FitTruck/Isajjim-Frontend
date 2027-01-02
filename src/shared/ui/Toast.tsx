import React, { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from './Icon';
import { font } from '../theme/typography';

const VISIBLE_MS = 5000;

export function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  const { top } = useSafeAreaInsets();
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const timer = setTimeout(() => close.current(), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [message]);
  return (
    <View pointerEvents="box-none" style={[styles.layer, { top: top + 8 }]}>
      <View style={styles.toast} accessibilityRole="alert" accessibilityLiveRegion="polite">
        <Icon name="warning24" />
        <Text style={styles.message}>{message}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="알림 닫기" onPress={onClose} hitSlop={8} style={styles.close}>
          <Icon name="dismiss20" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 10 },
  toast: {
    width: '100%', maxWidth: 331, minHeight: 72, padding: 12, gap: 12, flexDirection: 'row', alignItems: 'center',
    borderRadius: 99, backgroundColor: '#FFF', boxShadow: '0 8px 40px rgba(0,0,0,0.12)',
  },
  message: { ...font(17, 24, 'Medium'), flex: 1 },
  close: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#EEEEEECC', alignItems: 'center', justifyContent: 'center' },
});
