import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ChatRoomTarget } from '../../../domain/chat/chat';
import HeaderBackdrop from '../../../shared/ui/HeaderBackdrop';
import { RoundButton } from '../../../widgets/app-shell/MobileUI';
import ChatAvatar from './ChatAvatar';
import { chatTag } from '../lib/chatTag';

interface Props {
  target: ChatRoomTarget;
  onBack: () => void;
  onMenu: () => void;
}

export default function ChatHeader({ target, onBack, onMenu }: Props) {
  return (
    <View style={styles.header} pointerEvents="box-none">
      <HeaderBackdrop color="#ffffff" veil="85" height={62} />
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
  center: { alignItems: 'center', maxWidth: 160, flex: 1 },
  avatar: { marginBottom: -4, zIndex: 1 },
});
