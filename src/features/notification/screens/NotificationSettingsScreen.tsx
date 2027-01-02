import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Row, Section, SettingsScreen } from '../../settings/components/SettingsUI';
import { getPreferences, NotificationPreferences, savePreferences } from '../lib/notificationPreferences';
import { registerFCMToken, unregisterFCMToken } from '../lib/fcm';
import { getAccessToken } from '../../../shared/session/tokenStorage';

const services = [
  ['offer', '새로운 견적', '이사업체에서 보내는 견적 제안'],
  ['estimate', '견적 요청 현황', '요청한 견적의 접수 및 상태 변경'],
  ['chat', '채팅 메시지', '이사업체와 주고받는 대화'],
] as const;

export default function NotificationSettingsPage() {
  const [prefs, setPrefs] = useState<NotificationPreferences>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getPreferences().then(value => { if (active) setPrefs(value); });
    return () => { active = false; };
  }, []);

  const toggle = async (key: keyof NotificationPreferences) => {
    if (!prefs || busy) return;
    const next = { ...prefs, [key]: !prefs[key] };
    setBusy(true);
    setError('');
    try {
      await savePreferences(next);
      setPrefs(next);
      if (key !== 'marketing' && Platform.OS !== 'web' && getAccessToken()) {
        const synced = next.enabled ? await registerFCMToken() : await unregisterFCMToken();
        if (!synced) {
          await savePreferences(prefs);
          setPrefs(prefs);
          setError('알림 설정을 변경하지 못했어요. 기기 권한과 네트워크 연결을 확인해 주세요.');
        }
      }
    } catch {
      setError('알림 설정을 저장하지 못했어요.');
    } finally {
      setBusy(false);
    }
  };

  const control = (key: keyof NotificationPreferences, label: string) => {
    const on = !!prefs?.enabled && prefs[key];
    const disabled = !prefs || busy || (key !== 'enabled' && !prefs.enabled);
    return (
      <Pressable accessibilityRole="switch" accessibilityLabel={label}
        aria-checked={on} accessibilityState={{ checked: on, disabled }} disabled={disabled} hitSlop={8}
        style={[styles.track, on && styles.active]} onPress={() => toggle(key)}>
        <View style={styles.thumb} />
      </Pressable>
    );
  };

  return (
    <SettingsScreen title="알림 설정">
      <Section>
        <Row title="알림" right={control('enabled', '알림')} last />
      </Section>
      <Section title="서비스 알림">
        {services.map(([key, label, description], i) => (
          <Row key={key} title={label} description={description} right={control(key, label)} last={i === services.length - 1} />
        ))}
      </Section>
      <Section title="혜택 알림">
        <Row title="이벤트 및 혜택 알림" description="할인·프로모션 등 광고성 정보"
          right={control('marketing', '이벤트 및 혜택 알림')} last />
      </Section>
      <Text style={styles.info}>
        {error || (Platform.OS === 'web'
          ? '설정은 이 브라우저에 저장돼요. 푸시 알림은 모바일 앱에서 받을 수 있어요.'
          : '설정은 이 기기에서 받는 알림에만 적용돼요.')}
      </Text>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  track: { width: 64, height: 28, backgroundColor: '#DDD', borderRadius: 99, padding: 2, alignItems: 'flex-start' },
  active: { backgroundColor: '#FF480E', alignItems: 'flex-end' },
  thumb: { width: 38, height: 24, borderRadius: 99, backgroundColor: '#FFF' },
  info: { marginHorizontal: 12, fontFamily: 'Pretendard-Regular', fontSize: 13, color: '#666', lineHeight: 18 },
});
