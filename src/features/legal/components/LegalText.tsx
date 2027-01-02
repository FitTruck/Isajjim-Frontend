import React, { ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';
import { font } from '../../../shared/theme/typography';

export function Title({ children }: { children: ReactNode }) {
  return <Text style={font(24, 32, 'SemiBold')}>{children}</Text>;
}

export function Chapter({ title }: { title: string }) {
  return <Text accessibilityRole="header" style={styles.chapter}>{title}</Text>;
}

export function Article({ title }: { title: string }) {
  return <Text accessibilityRole="header" style={styles.article}>{title}</Text>;
}

export function Paragraph({ children }: { children: ReactNode }) {
  return <Text style={styles.paragraph}>{children}</Text>;
}

export function Item({ n, children }: { n: number; children: ReactNode }) {
  return <Text style={styles.paragraph}>{n}. {children}</Text>;
}

export function Bullet({ children }: { children: ReactNode }) {
  return <Text style={[styles.paragraph, styles.bullet]}>• {children}</Text>;
}

const styles = StyleSheet.create({
  chapter: { ...font(20, 28, 'SemiBold'), marginTop: 32 },
  article: { ...font(17, 24, 'SemiBold'), marginTop: 24 },
  paragraph: { ...font(15, 22, 'Regular', '#666'), marginTop: 8 },
  bullet: { paddingLeft: 12 },
});
