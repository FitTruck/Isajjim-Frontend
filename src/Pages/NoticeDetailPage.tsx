import React from 'react';
import { Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Card, CardScreen } from '../components/common/Cards';
import { PageState } from '../components/common/PageState';
import { font } from '../components/common/typography';
import { noticeDay, notices } from '../components/SettingsPage/notices';
import type { RootStackParamList } from '../types/navigation';
import { goBackOr } from '../utils/goBackOr';

export default function NoticeDetailPage({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'NoticeDetail'>) {
  const notice = notices.find(({ id }) => id === route.params.noticeId);
  return (
    <CardScreen title="공지사항" onBack={() => goBackOr(navigation, 'Notices')}>
      {notice ? (
        <Card>
          <View style={{ gap: 4 }}>
            <Text accessibilityRole="header" style={font(20, 28, 'SemiBold')}>{notice.title}</Text>
            <Text style={font(15, 22, 'Regular', '#666')}>{noticeDay(notice.date)}</Text>
          </View>
          <Text selectable style={[font(16, 24, 'Regular', '#444'), { marginTop: 4 }]}>{notice.body}</Text>
        </Card>
      ) : (
        <PageState icon="document48" title="공지사항을 찾을 수 없어요" description="목록에서 다시 확인해 주세요" />
      )}
    </CardScreen>
  );
}
