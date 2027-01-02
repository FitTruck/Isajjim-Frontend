import React, { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../shared/navigation/navigation';
import { RoundButton } from '../../../widgets/app-shell/MobileUI';
import { Brand } from '../../../shared/ui/Brand';
import { font } from '../../../shared/theme/typography';
import { goBackOr } from '../../../shared/navigation/goBackOr';

interface Props {
  title?: string;
  description?: string;
  footer?: ReactNode;
  children?: ReactNode;
}

export function PartnerHeader() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const back = () => goBackOr(navigation, 'Main');
  return (
    <View style={styles.header}>
      <RoundButton label="뒤로 가기" icon="back" size={44} onPress={back} />
      <Brand partner />
      <View style={styles.divider} />
      <Text style={[font(18, 26, 'Medium', '#666'), { flex: 1 }]}>파트너스</Text>
    </View>
  );
}

export function PartnerScreen({ title, description, footer, children }: Props) {
  return (
    <SafeAreaView style={styles.page}>
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ paddingHorizontal: 16 }}><PartnerHeader /></View>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {!!title && (
            <View style={styles.heading}>
              <Text accessibilityRole="header" style={font(28, 36, 'Bold')}>{title}</Text>
              <Text style={font(15, 22, 'Regular', '#666')}>{description}</Text>
            </View>
          )}
          {children}
        </ScrollView>
        {footer && <View style={styles.footer}>{footer}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#FFF' },
  container: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 64 },
  divider: { width: 1, height: 20, backgroundColor: '#DDD' },
  content: { flexGrow: 1, paddingTop: 16, paddingHorizontal: 16, paddingBottom: 24, gap: 16 },
  heading: { gap: 8 },
  footer: { paddingTop: 8, paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
});
