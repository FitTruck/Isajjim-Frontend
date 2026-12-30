import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon, type IconName } from './Icon';
import { brand } from './MobileUI';
import { font } from './typography';

interface Props {
  icon?: IconName;
  title: string;
  description: string;
  action?: string;
  onAction?: () => void;
}

export function PageState({ icon, title, description, action, onAction }: Props) {
  return (
    <View style={styles.center}>
      {icon && <Icon name={icon} />}
      <View style={styles.texts}>
        <Text style={[styles.title, !icon && { color: '#000' }]}>{title}</Text>
        <Text style={styles.description} lineBreakStrategyIOS="hangul-word">{description}</Text>
      </View>
      {!!action && (
        <Pressable accessibilityRole="button" onPress={onAction} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
          <Text style={font(17, 24, 'Medium')}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

export function PageLoading() {
  return <View style={styles.center}><ActivityIndicator color={brand} accessibilityLabel="불러오는 중" /></View>;
}

const styles = StyleSheet.create({
  center: { flex: 1, minHeight: 240, alignItems: 'center', justifyContent: 'center', gap: 20, paddingHorizontal: 16 },
  texts: { gap: 4, alignItems: 'center' },
  title: { ...font(20, 28, 'Medium', '#444'), textAlign: 'center' },
  description: { ...font(16, 24, 'Regular', '#666'), textAlign: 'center' },
  action: {
    minHeight: 44, paddingHorizontal: 16, justifyContent: 'center', borderRadius: 99, backgroundColor: '#F8F8F8',
    borderWidth: 0.5, borderColor: '#DDD', boxShadow: '0 8px 15px #00000005',
  },
  pressed: { opacity: 0.6 },
});
