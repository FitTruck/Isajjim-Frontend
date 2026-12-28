import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Bell, CalendarCheck, List, Receipt } from 'lucide-react-native';
import type { AppNotification } from '../../api/notificationApi';
import { brand } from '../common/MobileUI';
import { formatTime } from '../MyChatPage/roomList';
import { iconFor } from './notificationList';

const icons = { bell: Bell, calendar: CalendarCheck, receipt: Receipt, list: List };

interface Props {
  item: AppNotification;
  first: boolean;
  last: boolean;
  onPress: () => void;
}

export default function NotificationRow({ item, first, last, onPress }: Props) {
  const description = [item.body, formatTime(item.createdDate)].filter(Boolean).join(' · ');
  const Icon = icons[iconFor(item)];
  return (
    <View style={[styles.card, first && styles.first, last && styles.last]}>
      <Pressable accessibilityRole="button" onPress={onPress}
        accessibilityLabel={[!item.read && '읽지 않음', item.title, description].filter(Boolean).join(', ')}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <View style={styles.icon}><Icon size={20} color={item.read ? '#666' : brand} /></View>
        <View style={styles.text}>
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.description}>{description}</Text>
        </View>
        {!item.read && <View style={styles.unread} />}
      </Pressable>
      {!last && <View style={styles.divider} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#FFF' },
  first: { borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  last: { borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
  row: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 12 },
  pressed: { opacity: 0.6 },
  icon: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#F6F6F6', alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  title: { fontFamily: 'Pretendard-Medium', fontSize: 17, lineHeight: 24, color: '#000' },
  description: { fontFamily: 'Pretendard-Regular', fontSize: 13, lineHeight: 18, color: '#666' },
  unread: { width: 8, height: 8, borderRadius: 4, backgroundColor: brand },
  divider: { height: 1, backgroundColor: '#F2F2F2', marginLeft: 60, marginRight: 12 },
});
