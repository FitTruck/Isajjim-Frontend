import React, { useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ActionSheet } from '../components/common/AccountUI';
import { MobileHeader } from '../components/common/MobileUI';
import { type ConversationMessage, groupMessages } from '../components/MyChatPage/conversation';
import MessageBubble from '../components/MyChatPage/MessageBubble';
import { InquiryComposer } from '../components/SettingsPage/InquiryComposer';
import type { RootStackParamList } from '../types/navigation';

const SUPPORT_ID = 0;
const greeting = '안녕하세요, 이사찜이에요.\n궁금한 점을 남겨 주시면 확인하고 답변 드릴게요.';
const ignore = () => {};

export default function InquiryPage({ navigation }: NativeStackScreenProps<RootStackParamList, 'Inquiry'>) {
  const insets = useSafeAreaInsets();
  const [notice, setNotice] = useState<'unavailable' | 'voice'>();
  const [keyboard, setKeyboard] = useState(false);
  // 문의 API가 생기면 이 목록에 주고받은 글을 더한다. 내 글은 mine으로 그린다.
  const [messages] = useState<ConversationMessage[]>(() => [{
    messageId: SUPPORT_ID, roomId: SUPPORT_ID, senderId: SUPPORT_ID, content: greeting,
    type: 'TEXT', createdAt: new Date().toISOString(),
  }]);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  const close = () => setNotice(undefined);
  const openChat = () => {
    close();
    // 뒤로 오면 쓰던 글이 남아 있도록 이 화면을 닫지 않고 채팅을 위에 연다.
    navigation.navigate('MyChat');
  };

  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <MobileHeader title="문의하기" onBack={() => navigation.canGoBack() ? navigation.goBack() : navigation.replace('Settings')} />
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.messages} showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          {groupMessages(messages).map(group => (
            <MessageBubble key={group.message.messageId} group={group} mine={group.message.senderId !== SUPPORT_ID}
              preview={ignore} retry={ignore} onError={ignore} />
          ))}
        </ScrollView>
        <InquiryComposer paddingBottom={12 + (keyboard ? 0 : insets.bottom)} onSend={() => setNotice('unavailable')}
          onPickImages={() => setNotice('unavailable')} onVoiceHelp={() => setNotice('voice')} />
      </KeyboardAvoidingView>
      {notice === 'unavailable' && (
        <ActionSheet title="문의 접수를 준비하고 있어요" confirm="채팅 열기" cancel="닫기" onClose={close} onConfirm={openChat}
          description={'아직 문의를 보낼 수 없어요.\n이사에 대한 문의는 업체와의 채팅에서 할 수 있어요.'} />
      )}
      {notice === 'voice' && (
        <ActionSheet title="안내" onClose={close}
          description="메시지 입력란을 누른 후 기기의 키보드에서 음성 입력을 선택해 주세요." />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#FFF' },
  container: { flex: 1, width: '100%', maxWidth: 620, alignSelf: 'center' },
  messages: { flexGrow: 1, paddingTop: 8, paddingHorizontal: 16, paddingBottom: 16, gap: 20 },
});
