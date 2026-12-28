import React, { useEffect } from 'react';
import { ActivityIndicator, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AppNotification } from '../api/notificationApi';
import { setRedirectPath } from '../auth/tokenStorage';
import { TextButton } from '../components/common/Cards';
import { brand, MobileHeader } from '../components/common/MobileUI';
import { PageLoading, PageState } from '../components/common/PageState';
import { Toast } from '../components/common/Toast';
import { font } from '../components/common/typography';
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

function NotificationList({ navigation }: Pick<Props, 'navigation'>) {
  const { bottom } = useSafeAreaInsets();
  const { items, loading, failed, retry, refresh, loadMore, markRead, dismissFailure } = useNotifications();

  const open = (item: AppNotification) => {
    if (!navigation.isFocused()) return;
    void markRead(item);
    const quoteRequestId = linkedQuote(item);
    if (quoteRequestId) navigation.navigate('EstimateDetail', { quoteRequestId });
  };

  const footer = loading === 'more'
    ? <ActivityIndicator color={brand} accessibilityLabel="더 불러오는 중" style={styles.more} />
    : failed === 'more' ? <TextButton label="더 불러오지 못했어요. 다시 시도" onPress={loadMore} /> : null;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.page}>
      <View style={styles.container}>
        <MobileHeader title="알림" onBack={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main')} />
        {items ? (
          <SectionList
            sections={groupByDay(items)}
            keyExtractor={item => String(item.notificationId)}
            renderSectionHeader={({ section }) => <Text accessibilityRole="header" style={styles.title}>{section.title}</Text>}
            renderItem={({ item, index, section }) => (
              <NotificationRow item={item} first={index === 0} last={index === section.data.length - 1} onPress={() => open(item)} />
            )}
            renderSectionFooter={() => <View style={styles.sectionEnd} />}
            ListEmptyComponent={<PageState icon="alert48" title="아직 알림이 없어요" description="최근 90일간 받은 견적과 이사 소식이 여기에 표시돼요" />}
            ListFooterComponent={footer}
            contentContainerStyle={[styles.content, { paddingBottom: bottom + 24 }]}
            stickySectionHeadersEnabled={false}
            showsVerticalScrollIndicator={false}
            onEndReached={() => { if (failed !== 'more') loadMore(); }}
            onEndReachedThreshold={0.5}
            refreshControl={<RefreshControl refreshing={loading === 'refresh'} onRefresh={refresh} tintColor={brand} colors={[brand]} />}
          />
        ) : failed ? (
          <PageState title="알림을 불러오지 못했어요" description={'일시적인 문제가 발생했어요. 잠시 후\n다시 시도해 주세요.'}
            action="다시 시도" onAction={retry} />
        ) : <PageLoading />}
      </View>
      {failed === 'refresh' && <Toast message={'알림을 새로고침하지 못했어요\n다시 시도해 주세요'} onClose={dismissFailure} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F6F6F6' },
  container: { flex: 1, width: '100%', maxWidth: 620, alignSelf: 'center' },
  content: { flexGrow: 1, paddingHorizontal: 16 },
  title: { ...font(15, 20, 'Medium', '#666'), marginLeft: 12, marginBottom: 8 },
  sectionEnd: { height: 24 },
  more: { paddingVertical: 16 },
});
