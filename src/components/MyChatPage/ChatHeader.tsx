import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import type { ChatRoomTarget } from '../../types/chat';
import { RoundButton } from '../common/MobileUI';
import ChatAvatar from './ChatAvatar';
import { chatTag } from './chatTag';

interface Props {
  target: ChatRoomTarget;
  onBack: () => void;
  onMenu: () => void;
}

export default function ChatHeader({ target, onBack, onMenu }: Props) {
  return (
    <View style={styles.header} pointerEvents="box-none">
      <BlurView tint="light" intensity={28} style={styles.blur} pointerEvents="none" />
      <RoundButton label="뒤로 가기" icon="back" onPress={onBack} />
      <View style={styles.center} pointerEvents="none">
        <View style={styles.avatar}>
          <ChatAvatar name={target.name} uri={target.profileImageUrl} online={target.online} size={56} />
        </View>
        <View style={chatTag.box}>
          <Text style={chatTag.text} numberOfLines={1}>
            {target.name}
          </Text>
        </View>
      </View>
      <RoundButton label="더 보기" icon="more" onPress={onMenu} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    height: 102,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  blur: { position: 'absolute', top: 0, left: 0, right: 0, height: 62, backgroundColor: 'rgba(255,255,255,0.52)' },
  center: { alignItems: 'center', maxWidth: 160, flex: 1 },
  avatar: { marginBottom: -4, zIndex: 1 },
});
