import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Card } from '../../../widgets/app-shell/Cards';
import { brand } from '../../../widgets/app-shell/MobileUI';
import { font } from '../../../shared/theme/typography';
import { wonText } from '../../../domain/moving/moveText';
import { type PaymentMethod, paymentMethods } from '../lib/checkout';

export function MethodCard({ method, disabled, onChange }: {
  method: PaymentMethod; disabled: boolean; onChange: (method: PaymentMethod) => void;
}) {
  return (
    <Card>
      <View style={styles.methods}>
        <Text style={font(20, 28, 'SemiBold')}>결제 수단</Text>
        {(Object.keys(paymentMethods) as PaymentMethod[]).map(key => {
          const checked = key === method;
          return (
            <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked, disabled }} disabled={disabled}
              style={styles.method} onPress={() => onChange(key)}>
              <View style={[styles.check, checked && styles.checked]}>
                <Image source={require('../../../../assets/figma/5aad3c7962cb8ed5.svg')} style={styles.checkIcon} />
              </View>
              <Text style={font(17, 24, 'Medium')}>{paymentMethods[key]}</Text>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

export function TotalRow({ label, amount }: { label: string; amount: number }) {
  return (
    <View style={styles.total}>
      <Text style={font(17, 24, 'Medium')}>{label}</Text>
      <Text style={[font(22, 30, 'SemiBold'), styles.amount]}>{wonText(amount)}</Text>
    </View>
  );
}

export function Confirming() {
  return (
    <View style={styles.confirming} accessibilityLiveRegion="polite">
      <ActivityIndicator color={brand} />
      <Text style={font(20, 28, 'SemiBold')}>결제를 확인하고 있어요</Text>
      <Text style={font(16, 24, 'Regular', '#666')}>화면을 닫지 말고 잠시만 기다려 주세요</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  methods: { gap: 4 },
  method: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 12 },
  check: { width: 24, height: 24, borderRadius: 8, backgroundColor: '#DDD', alignItems: 'center', justifyContent: 'center' },
  checked: { backgroundColor: brand },
  checkIcon: { width: 16, height: 16 },
  total: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  amount: { flexShrink: 1, textAlign: 'right' },
  confirming: { flex: 1, minHeight: 240, alignItems: 'center', justifyContent: 'center', gap: 8 },
});
