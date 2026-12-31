import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CardScreen } from '../components/common/Cards';
import { PageState } from '../components/common/PageState';
import { noticeDay, notices } from '../components/SettingsPage/notices';
import { Row, Section } from '../components/SettingsPage/SettingsUI';
import type { RootStackParamList } from '../types/navigation';
import { goBackOr } from '../utils/goBackOr';

export default function NoticesPage({ navigation }: NativeStackScreenProps<RootStackParamList, 'Notices'>) {
  return (
    <CardScreen title="공지사항" onBack={() => goBackOr(navigation, 'Settings')}>
      {notices.length ? (
        <Section>
          {notices.map(({ id, title, date }, index) => (
            <Row key={id} title={title} description={noticeDay(date)} last={index === notices.length - 1}
              onPress={() => navigation.navigate('NoticeDetail', { noticeId: id })} />
          ))}
        </Section>
      ) : (
        <PageState icon="document48" title="아직 공지사항이 없어요" description="새로운 소식이 생기면 여기에 알려드려요" />
      )}
    </CardScreen>
  );
}
