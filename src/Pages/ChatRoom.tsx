import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  ActivityIndicator, FlatList, Keyboard, KeyboardAvoidingView, Linking, Platform,
  StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ArrowUp, Download } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';
import * as FileSystem from 'expo-file-system/legacy';
import type { ScrollView } from 'react-native';
import { RootStackParamList } from '../types/navigation';
import { ChatMessage, ChatRoomTarget } from '../types/chat';
import { createOrGetRoom, getMessages, markRead, getChatPresignedUrls, MESSAGE_PAGE_SIZE } from '../api/chatApi';
import { chatSocket } from '../api/chatSocket';
import { uploadFile } from '../api/uploadFile';
import { getMyUserId } from '../auth/tokenStorage';
import ImageViewerModal from '../components/common/ImageViewerModal';
import { RoundButton } from '../components/common/MobileUI';
import { ActionSheet } from '../components/common/AccountUI';
import { ConversationMessage, groupMessages, MessageGroup } from '../components/MyChatPage/conversation';
import { addUnsent, getUnsent, removeUnsent, subscribeUnsent } from '../components/MyChatPage/unsentMessages';
import ChatAvatar from '../components/MyChatPage/ChatAvatar';
import MessageBubble from '../components/MyChatPage/MessageBubble';
import MoveSummary from '../components/MyChatPage/MoveSummary';
import SamplePaymentCards from '../components/MyChatPage/SamplePaymentCards';

type Props = NativeStackScreenProps<RootStackParamList, 'ChatRoom'>;

// 목록 아래 여백까지는 마지막 메시지를 보고 있는 것으로 친다.
const LATEST_THRESHOLD = 24;

export default function ChatRoom(props: Props) {
  const { roomId, targetId, mockInitialMessage, targetName } = props.route.params;
  const key = mockInitialMessage != null ? 'sample:' + targetName + ':' + mockInitialMessage
    : roomId != null ? 'room:' + roomId : 'target:' + targetId;
  return <Conversation key={key} {...props} />;
}

function Conversation({ route, navigation }: Props) {
  const { roomId: initialId, targetId, targetName, targetProfileImageUrl, mockInitialMessage } = route.params;
  const sample = mockInitialMessage != null;
  const insets = useSafeAreaInsets();
  const myUserId = getMyUserId();
  const isFocused = useIsFocused();
  const [target, setTarget] = useState<ChatRoomTarget>({ name: targetName, profileImageUrl: targetProfileImageUrl });
  const [roomId, setRoomId] = useState(initialId);
  const [messages, setMessages] = useState<ConversationMessage[]>(() => sample ? [{
    messageId: -1, roomId: -1, senderId: -1, content: mockInitialMessage,
    type: 'TEXT', createdAt: new Date().toISOString(),
  }] : []);
  const [inputText, setInputText] = useState('');
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>(sample ? 'loaded' : 'loading');
  const [revision, setRevision] = useState(0);
  const [isSending, setSending] = useState(false);
  const [previewUri, setPreviewUri] = useState<string>();
  const [nextPage, setNextPage] = useState<number>();
  const [isLoadingMore, setLoadingMore] = useState(false);
  const [more, setMore] = useState(false);
  const [notice, setNotice] = useState('');
  const [keyboard, setKeyboard] = useState(false);
  const list = useRef<FlatList<MessageGroup>>(null);
  const upload = useRef<AbortController | null>(null);
  React.useLayoutEffect(() => {
    if (!isFocused) setSending(false);
    return () => { upload.current?.abort(); };
  }, [isFocused]);
  const scrollPending = useRef(true); // 다음에 목록이 바뀌면 마지막 메시지로 간다.
  const fromEnd = useRef(0); // 지금 보는 곳에서 목록 끝까지의 거리
  const unsent = useSyncExternalStore(subscribeUnsent, () => getUnsent(roomId), () => getUnsent(roomId));
  const groups = useMemo(() => groupMessages([...messages, ...unsent]), [messages, unsent]);
  // react-native-web에는 maintainVisibleContentPosition이 없어, 이전 메시지가 위에 붙으면 보던 위치로 직접 맞춘다.
  React.useLayoutEffect(() => {
    if (Platform.OS !== 'web' || scrollPending.current || fromEnd.current < LATEST_THRESHOLD) return;
    const node: HTMLElement | undefined = list.current?.getScrollableNode();
    if (node) node.scrollTop = node.scrollHeight - node.clientHeight - fromEnd.current;
  }, [groups, isLoadingMore]);

  useEffect(() => {
    if (!isFocused) return;
    const show = Keyboard.addListener('keyboardDidShow', () => {
      setKeyboard(true);
      list.current?.scrollToEnd({ animated: true });
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => { show.remove(); hide.remove(); };
  }, [isFocused]);

  useEffect(() => {
    if (!isFocused || sample) return;
    let active = true;
    let unsubscribe: (() => void) | undefined;
    const init = async () => {
      setStatus('loading');
      let id = initialId;
      if (!id && targetId) {
        const room = await createOrGetRoom(targetId);
        if (!active) return;
        id = room.roomId;
        setTarget(room.target);
      }
      if (!id) throw new Error('Missing chat room');
      const currentId = id;
      setRoomId(currentId);
      const data = await getMessages(currentId, 0);
      if (!active) return;
      setMessages([...data.messages].reverse());
      setNextPage(data.hasNext ? 1 : undefined);
      scrollPending.current = true;
      fromEnd.current = 0;
      setStatus('loaded');
      const read = () => markRead(currentId).catch(() => {});
      unsubscribe = chatSocket.subscribe('/sub/chat/rooms/' + currentId, (msg: ChatMessage) => {
        if (!active) return;
        scrollPending.current = true;
        setMessages(prev => prev.some(m => m.messageId === msg.messageId) ? prev : [...prev, msg]);
        read();
      });
      read();
    };
    init().catch(() => { if (active) setStatus('error'); });
    return () => { active = false; unsubscribe?.(); };
  }, [initialId, targetId, sample, revision, isFocused]);

  const loadMore = async () => {
    if (sample || !roomId || isLoadingMore || nextPage == null) return;
    if (fromEnd.current < LATEST_THRESHOLD) return;
    scrollPending.current = false;
    setLoadingMore(true);
    try {
      const data = await getMessages(roomId, nextPage);
      setMessages(prev => {
        const existing = new Set(prev.map(m => m.messageId));
        const older = [...data.messages].reverse().filter(m => !existing.has(m.messageId));
        return [...older, ...prev];
      });
      setNextPage(data.hasNext ? nextPage + 1 : undefined);
    } catch {
      setNotice('이전 메시지를 불러오지 못했어요.');
    } finally {
      setLoadingMore(false);
    }
  };

  const send = (content: string, type: ChatMessage['type'], retryId?: number) => {
    if (sample || !roomId || !content || status !== 'loaded') return;
    if (retryId != null) removeUnsent(roomId, retryId);
    const failed = () => {
      scrollPending.current = true;
      addUnsent(roomId, content, type);
    };
    try {
      chatSocket.send(roomId, content, type, failed);
    } catch {
      failed();
    }
  };

  const sendImages = async () => {
    if (sample || !roomId || isSending) return;
    const controller = new AbortController();
    upload.current = controller;
    const { signal } = controller;
    try {
      setSending(true);
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], quality: 0.8, allowsMultipleSelection: true, selectionLimit: 4,
      });
      if (result.canceled || signal.aborted) return;
      const assets = result.assets.slice(0, 4);
      const urls = await getChatPresignedUrls(assets.map((asset, i) =>
        asset.fileName?.slice(-100) ?? `chat_${Date.now()}_${i}.jpg`));
      if (signal.aborted) return;
      await Promise.all(assets.map((asset, i) => uploadFile(urls[i].presignedUrl, asset.uri, asset.mimeType, signal)));
      if (!signal.aborted && navigation.isFocused()) assets.forEach((_, index) => send(urls[index].fileUrl, 'IMAGE'));
    } catch {
      if (!signal.aborted) setNotice('사진을 보내지 못했어요. 다시 시도해 주세요.');
    } finally {
      if (!signal.aborted) setSending(false);
    }
  };

  const saveImage = async (uri: string) => {
    try {
      if (!/^https?:\/\//i.test(uri)) throw new Error('Invalid image URL');
      if (Platform.OS === 'web') {
        await Linking.openURL(uri);
        return;
      }
      const permission = await MediaLibrary.requestPermissionsAsync(true);
      if (!permission.granted) {
        setNotice('사진 저장 권한이 필요해요.');
        return;
      }
      const extension = uri.match(/\.(png|webp|heic|jpe?g)(?=[?#]|$)/i)?.[1] ?? 'jpg';
      const localUri = FileSystem.cacheDirectory + `chat_${Date.now()}.${extension}`;
      try {
        const file = await FileSystem.downloadAsync(uri, localUri);
        if (file.status !== 200) throw new Error('Download failed');
        await MediaLibrary.saveToLibraryAsync(localUri);
        setNotice('사진을 저장했어요.');
      } finally {
        await FileSystem.deleteAsync(localUri, { idempotent: true }).catch(() => {});
      }
    } catch {
      setNotice('사진을 저장하지 못했어요.');
    } finally {
      setPreviewUri(undefined);
    }
  };

  const ready = status === 'loaded' && isFocused;
  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {status === 'loading' ? <ActivityIndicator style={styles.flex} color="#FF480E" /> : status === 'error' ? (
          <View style={styles.error}>
            <Text style={styles.errorText}>채팅방을 불러오지 못했어요</Text>
            <TouchableOpacity accessibilityRole="button" style={styles.tag} onPress={() => setRevision(n => n + 1)}>
              <Text style={styles.name}>다시 시도</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            ref={list} style={styles.flex} data={groups} keyExtractor={item => String(item.message.messageId)}
            renderItem={({ item }) => (
              <MessageBubble group={item} mine={item.message.failed || item.message.senderId === myUserId}
                preview={setPreviewUri} retry={msg => send(msg.content, msg.type, msg.messageId)}
                onError={() => setNotice('파일을 열지 못했어요.')} />
            )}
            contentContainerStyle={styles.history} showsVerticalScrollIndicator={false}
            onStartReachedThreshold={0.1} onStartReached={loadMore}
            maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
            // 첫 페이지를 나누어 그리면 열 때 목록이 여러 번 움직인다. 웹은 위치를 맞추려면 모두 그려져 있어야 한다.
            initialNumToRender={Platform.OS === 'web' ? groups.length : MESSAGE_PAGE_SIZE + unsent.length}
            // 기본값(50ms)이면 웹에서 fromEnd가 늦어 위치가 어긋나고 이전 메시지를 한 번 더 불러온다.
            scrollEventThrottle={Platform.OS === 'web' ? 1 : undefined}
            onScroll={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
              fromEnd.current = contentSize.height - layoutMeasurement.height - contentOffset.y;
            }}
            onContentSizeChange={() => {
              if (!scrollPending.current && fromEnd.current >= LATEST_THRESHOLD) return;
              scrollPending.current = false;
              // FlatList의 scrollToEnd는 아직 재지 않은 메시지의 높이를 어림해 끝에 못 미친다.
              (list.current?.getNativeScrollRef() as ScrollView | null)?.scrollToEnd({ animated: false });
            }}
            ListHeaderComponent={isLoadingMore ? <ActivityIndicator color="#FF480E" />
              : sample ? <MoveSummary /> : null}
            ListFooterComponent={sample && route.params.mockPrice ? (
              <SamplePaymentCards company={targetName} price={route.params.mockPrice}
                onShowReceipt={() => { scrollPending.current = true; }} />
            ) : null}
          />
        )}
        <View style={styles.header} pointerEvents="box-none">
          <BlurView tint="light" intensity={28} style={styles.blur} pointerEvents="none" />
          <RoundButton label="뒤로 가기" icon="back" onPress={() => navigation.goBack()} />
          <View style={styles.center} pointerEvents="none">
            <View style={styles.avatar}>
              <ChatAvatar name={target.name} uri={sample ? undefined : target.profileImageUrl} online={target.online} size={56} />
            </View>
            <View style={styles.tag}><Text style={styles.name} numberOfLines={1}>{target.name}</Text></View>
          </View>
          <RoundButton label="더 보기" icon="more" onPress={() => setMore(true)} />
        </View>

        {sample ? (
          <View style={{ padding: 16, paddingBottom: 16 + insets.bottom }}>
            <Text style={[styles.name, { textAlign: 'center' }]}>예시 대화 · 메시지를 보낼 수 없어요</Text>
          </View>
        ) : (
          <View style={[styles.inputBar, { paddingBottom: 12 + (keyboard ? 0 : insets.bottom) }]}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="사진 보내기" disabled={!ready || isSending}
              style={styles.add} onPress={sendImages}>
              {isSending ? <ActivityIndicator color="#FF480E" /> : (
                <Image source={require('../../assets/figma/20618733bb0ca94c.svg')} style={{ width: 24, height: 24 }} />
              )}
            </TouchableOpacity>
            <View style={styles.field}>
              <TextInput
                style={styles.input} value={inputText} editable={ready} onChangeText={setInputText}
                accessibilityLabel="메시지 입력" placeholder="메시지 입력" placeholderTextColor="#888"
                selectionColor="#FF480E" multiline numberOfLines={Platform.OS === 'web' ? 1 : undefined} maxLength={2000}
              />
              {inputText.trim() ? (
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="메시지 보내기" style={styles.send}
                  disabled={!ready} onPress={() => { send(inputText.trim(), 'TEXT'); setInputText(''); }}>
                  <ArrowUp size={22} color="#FFF" />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="음성 입력 안내" style={styles.mic}
                  onPress={() => setNotice('메시지 입력란을 누른 후 기기의 키보드에서 음성 입력을 선택해 주세요.')}>
                  <Image source={require('../../assets/figma/5f59d59766e52f2d.svg')} style={{ width: 24, height: 24 }} />
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
      </KeyboardAvoidingView>

      {more && (
        <ActionSheet title={target.name} onClose={() => setMore(false)} confirm="알림 설정"
          onConfirm={() => { setMore(false); navigation.navigate('NotificationSettings'); }} />
      )}
      {!!notice && <ActionSheet title="안내" description={notice} onClose={() => setNotice('')} />}
      {previewUri && (
        <ImageViewerModal visible onClose={() => setPreviewUri(undefined)} count={1}
          renderImage={(_, w, h) => (
            <Image source={{ uri: previewUri }} style={{ width: w, height: h * 0.85 }} contentFit="contain" cachePolicy="memory-disk" />
          )}
          bottomActions={
            <TouchableOpacity style={styles.previewSave} onPress={() => saveImage(previewUri)}>
              <Download size={20} color="#FFF" />
              <Text style={styles.saveText}>{Platform.OS === 'web' ? '원본 열기' : '저장'}</Text>
            </TouchableOpacity>
          } />
      )}
    </SafeAreaView>
  );
}

const glass = {
  backgroundColor: '#F9F9F9', borderWidth: 0.5, borderColor: '#DDD', borderRadius: 24,
  boxShadow: '0 8px 15px #00000005',
};
const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { flex: 1, backgroundColor: '#FFF' },
  container: { flex: 1, width: '100%', maxWidth: 620, alignSelf: 'center' },
  header: {
    position: 'absolute', left: 0, top: 0, right: 0, height: 102, flexDirection: 'row',
    alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8,
  },
  blur: { position: 'absolute', top: 0, left: 0, right: 0, height: 62, backgroundColor: 'rgba(255,255,255,0.52)' },
  center: { alignItems: 'center', maxWidth: 160, flex: 1 },
  avatar: { marginBottom: -4, zIndex: 1 },
  tag: { ...glass, paddingVertical: 6, paddingHorizontal: 12, maxWidth: '100%' },
  name: { fontFamily: 'Pretendard-Medium', fontSize: 15, lineHeight: 22, letterSpacing: -0.15 },
  history: { paddingHorizontal: 16, paddingTop: 118, paddingBottom: 16, gap: 20 },
  error: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20 },
  errorText: { fontFamily: 'Pretendard-SemiBold', fontSize: 20, lineHeight: 28 },
  inputBar: { padding: 12, flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  add: { ...glass, width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  field: { ...glass, flex: 1, flexDirection: 'row', alignItems: 'flex-end', minHeight: 44 },
  input: {
    flex: 1, paddingLeft: 16, paddingRight: 8, paddingVertical: 10, minHeight: 44, maxHeight: 120,
    fontSize: 17, fontFamily: 'Pretendard-Regular', lineHeight: 24, letterSpacing: -0.17,
  },
  mic: { padding: 10 },
  send: { margin: 5, width: 34, height: 34, borderRadius: 17, backgroundColor: '#FF480E', alignItems: 'center', justifyContent: 'center' },
  previewSave: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 24 },
  saveText: { color: '#FFF', fontSize: 14, fontFamily: 'Pretendard-SemiBold' },
});
