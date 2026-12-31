import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CardScreen } from '../components/common/Cards';
import { Icon } from '../components/common/Icon';
import { font } from '../components/common/typography';
import { faqs } from '../components/SettingsPage/faqs';
import type { RootStackParamList } from '../types/navigation';
import { goBackOr } from '../utils/goBackOr';

// 웹에서도 iOS처럼 단어 중간에서 줄을 나누지 않는다.
const keepWords = Platform.OS === 'web' ? { wordBreak: 'keep-all' } as object : null;

function FaqCard({ question, answer, initiallyOpen }: { question: string; answer: string; initiallyOpen: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open}
        onPress={() => setOpen(value => !value)} style={styles.question}>
        <Text style={[font(17, 24, 'Medium'), { flex: 1 }]}>{question}</Text>
        <Icon name={open ? 'chevronUp20' : 'chevronDown20'} />
      </Pressable>
      {open && <Text style={[styles.answer, keepWords]} lineBreakStrategyIOS="hangul-word">{answer}</Text>}
    </View>
  );
}

export default function FaqPage({ navigation }: NativeStackScreenProps<RootStackParamList, 'Faq'>) {
  return (
    <CardScreen title="자주 묻는 질문" onBack={() => goBackOr(navigation, 'Settings')}>
      <View style={{ gap: 12 }}>
        {faqs.map((faq, index) => <FaqCard key={faq.question} {...faq} initiallyOpen={index === 0} />)}
      </View>
    </CardScreen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, backgroundColor: '#FFF' },
  question: { padding: 16, gap: 12, flexDirection: 'row', alignItems: 'center' },
  answer: { ...font(15, 22, 'Regular', '#666'), paddingHorizontal: 16, paddingBottom: 16, marginTop: -4 },
});
