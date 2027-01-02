import React from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { ConversationMessage, getPdfLink, MessageGroup } from '../../domain/chat/conversation';

interface Props {
  group: MessageGroup;
  mine: boolean;
  preview: (uri: string) => void;
  retry: (message: ConversationMessage) => void;
  onError: () => void;
}

export function DateDivider({ date }: { date: string }) {
  return (
    <View style={styles.date}>
      <View style={styles.line} />
      <Text style={styles.time}>{date}</Text>
      <View style={styles.line} />
    </View>
  );
}

export default function MessageBubble({ group, mine, preview, retry, onError }: Props) {
  const { message, photos, time, day } = group;
  const { width } = useWindowDimensions();
  const pdf = !mine && message.type === 'TEXT' && getPdfLink(message.content);
  const size = Math.max(80, Math.min(240, width - (message.failed ? 144 : 92)));
  const cell = photos.length === 1 ? size : (size - 2) / 2;

  return (
    <>
      {day && <View style={{ marginBottom: 20 }}><DateDivider date={day} /></View>}
      <View style={[styles.row, mine && styles.mine]}>
        {message.failed && (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="메시지 다시 보내기" onPress={() => retry(message)}
            style={styles.retry}>
            <Image source={require('../../../assets/figma/c51d23f8b3036454.svg')} style={{ width: 24, height: 24 }} />
          </TouchableOpacity>
        )}
        {photos.length ? (
          <View style={[styles.photos, mine ? styles.sent : styles.received, { width: size }]}>
            {photos.map((uri, index) => (
              <TouchableOpacity key={index} accessibilityRole="imagebutton" accessibilityLabel="사진 크게 보기"
                onPress={() => preview(uri)}>
                <Image source={{ uri }} style={{ width: photos.length === 3 && !index ? size : cell, height: cell }}
                  contentFit="cover" cachePolicy="memory-disk" enforceEarlyResizing />
              </TouchableOpacity>
            ))}
          </View>
        ) : pdf ? (
          <TouchableOpacity style={[styles.file, styles.received]} accessibilityRole="link"
            onPress={() => Linking.openURL(pdf.url.href).catch(onError)}>
            <View style={styles.fileData}>
              <Text numberOfLines={1} style={styles.filename}>{pdf.name}</Text>
              <Text numberOfLines={1} style={styles.time}>PDF · {pdf.url.hostname}</Text>
            </View>
            <Image source={require('../../../assets/figma/70a21d1b18cd0c17.svg')} style={{ width: 24, height: 24 }} />
          </TouchableOpacity>
        ) : (
          <View style={[styles.bubble, mine ? styles.sent : styles.received]}>
            <Text selectable style={[styles.text, mine && styles.myText]}>{message.content}</Text>
          </View>
        )}
        {!!time && (
          <View style={styles.status}>
            {message.failed && <Text style={[styles.time, styles.failure]}>전송 실패</Text>}
            <Text style={styles.time}>{time}</Text>
          </View>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  date: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  line: { height: 1, backgroundColor: '#F2F2F2', flex: 1 },
  mine: { flexDirection: 'row-reverse' },
  status: { alignItems: 'flex-end', gap: 2 },
  time: { fontFamily: 'Pretendard-Regular', fontSize: 13, color: '#888', lineHeight: 18, letterSpacing: -0.13 },
  failure: { color: '#FF383C' },
  retry: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: '#EEE', alignItems: 'center', justifyContent: 'center' },
  photos: { flexDirection: 'row', flexWrap: 'wrap', overflow: 'hidden', gap: 2, borderRadius: 24 },
  bubble: { flexShrink: 1, maxWidth: 301, padding: 12, borderRadius: 24 },
  sent: { backgroundColor: '#FF480E', borderBottomRightRadius: 8 },
  received: { backgroundColor: '#F6F6F6', borderTopLeftRadius: 8 },
  text: { fontFamily: 'Pretendard-Regular', fontSize: 17, color: '#000', lineHeight: 24, letterSpacing: -0.17 },
  myText: { fontFamily: 'Pretendard-Medium', color: '#FFF' },
  file: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 12, gap: 12, maxWidth: 301 },
  fileData: { flexShrink: 1, gap: 2 },
  filename: { fontFamily: 'Pretendard-Medium', fontSize: 16, letterSpacing: -0.16, lineHeight: 24 },
});
