import React, { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image, ImageSource } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../types/navigation';
import { MobileHeader, NotificationBell } from '../common/MobileUI';
import { AccountTabs } from '../common/AccountUI';

export function SettingsScreen({ title, children }: { title?: string; children: ReactNode }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.page}>
      <View style={styles.container}>
        {title ? <MobileHeader title={title} onBack={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Settings')} /> : (
          <View style={styles.header}>
            <Text style={styles.heading}>마이페이지</Text>
            <NotificationBell />
          </View>
        )}
        <ScrollView
          contentContainerStyle={[styles.content, { paddingTop: title ? 0 : 8, paddingBottom: 100 + insets.bottom }]}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </View>
      <AccountTabs />
    </SafeAreaView>
  );
}

export function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      {title && <Text style={styles.title}>{title}</Text>}
      <View style={styles.card}>{children}</View>
    </View>
  );
}

type RowProps = {
  title: string;
  description?: string;
  above?: string;
  icon?: ImageSource | number;
  onPress?: () => void;
  right?: ReactNode;
  last?: boolean;
};

export function Row({ title, description, above, icon, onPress, right, last }: RowProps) {
  const content = (
    <>
      {icon && (
        <View style={styles.icon}>
          <Image source={icon} style={{ width: 20, height: 20 }} />
        </View>
      )}
      <View style={styles.text}>
        {above && <Text style={styles.description}>{above}</Text>}
        <Text style={[styles.label, !description && !above && styles.plain]}>{title}</Text>
        {description && <Text style={styles.description}>{description}</Text>}
      </View>
      {right ?? (onPress && (
        <Image source={require('../../../assets/figma/b159fae893706897.svg')} style={{ width: 24, height: 24 }} />
      ))}
    </>
  );
  return (
    <>
      {onPress ? (
        <TouchableOpacity style={styles.row} onPress={onPress} accessibilityRole="button">
          {content}
        </TouchableOpacity>
      ) : <View style={styles.row}>{content}</View>}
      {!last && <View style={[styles.divider, !!icon && { marginLeft: 60 }]} />}
    </>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F6F6F6' },
  container: { width: '100%', maxWidth: 620, flex: 1, alignSelf: 'center' },
  header: {
    flexDirection: 'row', paddingHorizontal: 16, minHeight: 64,
    justifyContent: 'space-between', alignItems: 'center',
  },
  heading: { fontSize: 24, fontFamily: 'Pretendard-Bold', letterSpacing: -0.24, lineHeight: 32 },
  content: { paddingHorizontal: 16, gap: 24 },
  section: { gap: 8 },
  title: { fontSize: 15, lineHeight: 20, fontFamily: 'Pretendard-Medium', letterSpacing: -0.15, color: '#666', marginLeft: 12 },
  card: { backgroundColor: '#FFF', borderRadius: 20 },
  row: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 12 },
  icon: { width: 36, height: 36, backgroundColor: '#F6F6F6', alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  text: { flex: 1, gap: 2 },
  label: { fontSize: 17, fontFamily: 'Pretendard-Medium', lineHeight: 24, letterSpacing: -0.17, color: '#000' },
  plain: { paddingVertical: 2, color: '#444' },
  description: { fontSize: 13, fontFamily: 'Pretendard-Regular', lineHeight: 18, letterSpacing: -0.13, color: '#666' },
  divider: { height: 1, backgroundColor: '#F2F2F2', marginHorizontal: 12 },
});
