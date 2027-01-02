import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { AppNotification } from '../api/notificationApi';
import { Icon } from '../../../shared/ui/Icon';
import { brand } from '../../../widgets/app-shell/MobileUI';
import { font } from '../../../shared/theme/typography';
import { formatTime } from '../../chat/lib/roomList';
import { iconFor } from '../lib/notificationList';

interface Props {
  item: AppNotification;
  first: boolean;
  last: boolean;
  onPress: () => void;
}

export default function NotificationRow({ item, first, last, onPress }: Props) {
  const description = [item.body, formatTime(item.createdDate)].filter(Boolean).join(' · ');
  return (
    <View style={[styles.card, first && styles.first, last && styles.last]}>
      <Pressable accessibilityRole="button" onPress={onPress}
        accessibilityLabel={[!item.read && '읽지 않음', item.title, description].filter(Boolean).join(', ')}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <View style={styles.icon}><Icon name={iconFor(item)} tintColor={item.read ? undefined : brand} /></View>
        <View style={styles.text}>
          <Text style={font(17, 24, 'Medium')}>{item.title}</Text>
          <Text style={font(13, 18, 'Regular', '#666')}>{description}</Text>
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
  unread: { width: 8, height: 8, borderRadius: 4, backgroundColor: brand },
  divider: { height: 1, backgroundColor: '#F2F2F2', marginLeft: 60, marginRight: 12 },
});
