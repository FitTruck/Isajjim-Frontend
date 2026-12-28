import React, { useEffect } from 'react';
import { ActivityIndicator, RefreshControl, SectionList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Bell } from 'lucide-react-native';
import type { AppNotification } from '../api/notificationApi';
import { setRedirectPath } from '../auth/tokenStorage';
import { brand, MobileHeader } from '../components/common/MobileUI';
import { groupByDay, linkedQuote } from '../components/NotificationsPage/notificationList';
import NotificationRow from '../components/NotificationsPage/NotificationRow';
import { useNotifications } from '../components/NotificationsPage/useNotifications';
import { useAuth } from '../context/AuthContext';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;

export default function NotificationsPage({ navigation }: Props) {
  const { isAuthenticated } = useAuth();
  useEffect(() => {
    if (!isAuthenticated && navigation.isFocused()) {
      setRedirectPath('Notifications');
      navigation.replace('Login');
    }
  }, [isAuthenticated, navigation]);

  return isAuthenticated ? <NotificationList navigation={navigation} /> : null;
}

function RetryButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <TouchableOpacity accessibilityRole="button" style={styles.retry} onPress={onPress}>
      <Text style={styles.retryText}>{label}</Text>
    </TouchableOpacity>
  );
}

function NotificationList({ navigation }: Pick<Props, 'navigation'>) {
  const { bottom } = useSafeAreaInsets();
  const { items, loading, failed, retry, refresh, loadMore, markRead } = useNotifications();

  const open = (item: AppNotification) => {
    if (!navigation.isFocused()) return;
    void markRead(item);
    const quoteRequestId = linkedQuote(item);
    if (quoteRequestId) navigation.navigate('EstimateDetail', { quoteRequestId });
  };

  const footer = loading === 'more'
    ? <ActivityIndicator color={brand} accessibilityLabel="더 불러오는 중" style={styles.more} />
    : failed === 'more' ? <RetryButton label="더 불러오지 못했어요. 다시 시도" onPress={loadMore} /> : null;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.page}>
      <View style={styles.container}>
        <MobileHeader title="알림" onBack={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main')} />
        {failed === 'refresh' && <RetryButton label="알림을 새로고침하지 못했어요. 다시 시도" onPress={refresh} />}
        {items ? (
          <SectionList
            sections={groupByDay(items)}
            keyExtractor={item => String(item.notificationId)}
            renderSectionHeader={({ section }) => <Text accessibilityRole="header" style={styles.title}>{section.title}</Text>}
            renderItem={({ item, index, section }) => (
              <NotificationRow item={item} first={index === 0} last={index === section.data.length - 1} onPress={() => open(item)} />
            )}
            renderSectionFooter={() => <View style={styles.sectionEnd} />}
            ListEmptyComponent={
              <View style={styles.center}>
                <Bell size={48} color="#999" />
                <Text style={styles.message}>아직 알림이 없어요</Text>
                <Text style={styles.description}>최근 90일간 받은 견적과 이사 소식이 여기에 표시돼요</Text>
              </View>
            }
            ListFooterComponent={footer}
            contentContainerStyle={[styles.content, { paddingBottom: bottom + 24 }]}
            stickySectionHeadersEnabled={false}
            showsVerticalScrollIndicator={false}
            onEndReached={() => { if (failed !== 'more') loadMore(); }}
            onEndReachedThreshold={0.5}
            refreshControl={<RefreshControl refreshing={loading === 'refresh'} onRefresh={refresh} tintColor={brand} colors={[brand]} />}
          />
        ) : failed ? (
          <View style={styles.center}>
            <Text style={styles.message}>알림을 불러오지 못했어요</Text>
            <Text style={styles.description}>잠시 후 다시 시도해 주세요.</Text>
            <RetryButton label="다시 시도" onPress={retry} />
          </View>
        ) : <ActivityIndicator style={styles.center} color={brand} accessibilityLabel="알림을 불러오는 중" />}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F6F6F6' },
  container: { flex: 1, width: '100%', maxWidth: 620, alignSelf: 'center' },
  content: { flexGrow: 1, paddingHorizontal: 16 },
  title: { fontFamily: 'Pretendard-Medium', fontSize: 15, lineHeight: 20, color: '#666', marginLeft: 12, marginBottom: 8 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16, gap: 12 },
  message: { fontFamily: 'Pretendard-Medium', fontSize: 20, lineHeight: 28, textAlign: 'center', color: '#444' },
  description: { fontFamily: 'Pretendard-Regular', fontSize: 16, lineHeight: 24, textAlign: 'center', color: '#666' },
  retry: { alignSelf: 'center', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 24, backgroundColor: '#FFF' },
  retryText: { fontFamily: 'Pretendard-Medium', fontSize: 16, lineHeight: 24, textAlign: 'center', color: '#222' },
  sectionEnd: { height: 24 },
  more: { paddingVertical: 16 },
});
