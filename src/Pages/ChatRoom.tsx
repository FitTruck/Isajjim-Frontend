import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  ActivityIndicator, FlatList, Keyboard, Linking, Platform,
  StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Download } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';
import * as FileSystem from 'expo-file-system/legacy';
import type { ScrollView } from 'react-native';
import { useEstimate } from '../context/EstimateContext';
import { RootStackParamList } from '../types/navigation';
import { ChatMessage } from '../types/chat';
import { getChatPresignedUrls, MESSAGE_PAGE_SIZE } from '../api/chatApi';
import { chatSocket } from '../api/chatSocket';
import { uploadFile } from '../api/uploadFile';
import { getMyUserId } from '../auth/tokenStorage';
import ImageViewerModal from '../components/common/ImageViewerModal';
import KeyboardAvoider from '../components/common/KeyboardAvoider';
import { RoundButton } from '../components/common/MobileUI';
import { ActionSheet } from '../components/common/AccountUI';
import { groupMessages, MessageGroup } from '../components/MyChatPage/conversation';
import { addUnsent, getUnsent, removeUnsent, subscribeUnsent } from '../components/MyChatPage/unsentMessages';
import { useChatMessages } from '../components/MyChatPage/useChatMessages';
import ChatAvatar from '../components/MyChatPage/ChatAvatar';
import MessageBubble from '../components/MyChatPage/MessageBubble';
import MessageComposer from '../components/MyChatPage/MessageComposer';
import ConversationHeader from '../components/MyChatPage/ConversationHeader';
import PaymentCard from '../components/MyChatPage/PaymentCard';
import RoomMenu from '../components/MyChatPage/RoomMenu';
import { chatPayment, partnerIdOf } from '../components/MyChatPage/chatPayment';
import { useRoomDetail } from '../components/MyChatPage/useRoomDetail';
import { font } from '../components/common/typography';
import { dateKey } from '../components/UserSelectPage/moveDetails';
import { vehicleText } from '../utils/moveText';

type Props = NativeStackScreenProps<RootStackParamList, 'ChatRoom'>;

const LATEST_THRESHOLD = 24;

export default function ChatRoom(props: Props) {
  const { roomId, targetId, quoteRequestId } = props.route.params;
  const key = roomId != null ? 'room:' + roomId : 'target:' + targetId;
  return <Conversation key={key + ':' + (quoteRequestId ?? '')} {...props} />;
}

function Conversation({ route, navigation }: Props) {
  const { roomId: initialId, targetId, quoteRequestId, targetName, targetProfileImageUrl } = route.params;
  const insets = useSafeAreaInsets();
  const myUserId = getMyUserId();
  const isFocused = useIsFocused();
  const chat = useChatMessages({ roomId: initialId, targetId, enabled: isFocused });
  const { roomId, messages, isLoadingMore, status } = chat;
  const { room, move, ...detail } = useRoomDetail(roomId, isFocused, quoteRequestId);
  const { submitted } = useEstimate();
  const times = submitted && move && submitted.estimateId === move.request.estimateId &&
    submitted.movingDate === move.request.movingDate ? submitted.movingTimes : undefined;
  const target = room?.target ?? chat.target ?? { name: targetName, profileImageUrl: targetProfileImageUrl };
  const blocked = room?.blockedByMe;
  const vehicles = move?.estimate ? vehicleText(move.estimate.items) : '';
  const partnerId = room && partnerIdOf(room, myUserId);
  const payment = partnerId && move ? chatPayment(move.request, partnerId, dateKey(new Date())) : null;
  const [isSending, setSending] = useState(false);
  const [previewUri, setPreviewUri] = useState<string>();
  const [menu, setMenu] = useState<'menu' | 'block'>();
  const [notice, setNotice] = useState('');
  const [keyboard, setKeyboard] = useState(false);
  const list = useRef<FlatList<MessageGroup>>(null);
  const upload = useRef<AbortController | null>(null);
  React.useLayoutEffect(() => {
    if (!isFocused) setSending(false);
    return () => { upload.current?.abort(); };
  }, [isFocused]);
  const scrollPending = useRef(true);
  const fromEnd = useRef(0);
  const unsent = useSyncExternalStore(subscribeUnsent, () => getUnsent(roomId), () => getUnsent(roomId));
  const groups = useMemo(() => groupMessages([...messages, ...unsent]), [messages, unsent]);
  const latestId = messages.at(-1)?.messageId;
  React.useLayoutEffect(() => {
    scrollPending.current = true;
    fromEnd.current = 0;
  }, [status, latestId]);
  React.useLayoutEffect(() => {
    if (Platform.OS !== 'web' || scrollPending.current || fromEnd.current < LATEST_THRESHOLD) return;
    const node: HTMLElement | undefined = list.current?.getScrollableNode();
    if (node) node.scrollTop = node.scrollHeight - node.clientHeight - fromEnd.current;
  }, [groups, isLoadingMore, room, move, detail.failed]);

  useEffect(() => {
    if (!isFocused) return;
    const show = Keyboard.addListener('keyboardDidShow', () => {
      setKeyboard(true);
      list.current?.scrollToEnd({ animated: true });
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => { show.remove(); hide.remove(); };
  }, [isFocused]);

  const loadMore = async () => {
    if (!chat.hasMore || isLoadingMore || fromEnd.current < LATEST_THRESHOLD) return;
    scrollPending.current = false;
    try {
      await chat.loadMore();
    } catch {
      setNotice('이전 메시지를 불러오지 못했어요.');
    }
  };

  const send = (content: string, type: ChatMessage['type'], retryId?: number) => {
    if (!roomId || !content || status !== 'loaded') return;
    if (blocked) {
      setNotice('차단한 상대에게는 메시지를 보낼 수 없어요.');
      return;
    }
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
    if (!roomId || isSending) return;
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

  const leave = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.replace('MyChat');
  };

  const ready = status === 'loaded' && isFocused;
  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <KeyboardAvoider style={styles.container}>
        {status === 'loading' ? <ActivityIndicator style={styles.flex} color="#FF480E" /> : status === 'error' ? (
          <View style={styles.error}>
            <Text style={styles.errorText}>채팅방을 불러오지 못했어요</Text>
            <TouchableOpacity accessibilityRole="button" style={styles.tag} onPress={chat.retry}>
              <Text style={styles.name}>다시 시도</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            ref={list} style={styles.flex} data={groups} keyExtractor={item => String(item.message.messageId)}
            renderItem={({ item, index }) => (
              <MessageBubble group={index === 0 ? { ...item, day: undefined } : item} mine={item.message.failed || item.message.senderId === myUserId}
                preview={setPreviewUri} retry={msg => send(msg.content, msg.type, msg.messageId)}
                onError={() => setNotice('파일을 열지 못했어요.')} />
            )}
            contentContainerStyle={styles.history} showsVerticalScrollIndicator={false}
            onStartReachedThreshold={0.1} onStartReached={loadMore}
            maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
            initialNumToRender={Platform.OS === 'web' ? groups.length : MESSAGE_PAGE_SIZE + unsent.length}
            scrollEventThrottle={Platform.OS === 'web' ? 1 : undefined}
            onScroll={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
              fromEnd.current = contentSize.height - layoutMeasurement.height - contentOffset.y;
            }}
            onContentSizeChange={() => {
              if (!scrollPending.current && fromEnd.current >= LATEST_THRESHOLD) return;
              scrollPending.current = false;
              (list.current?.getNativeScrollRef() as ScrollView | null)?.scrollToEnd({ animated: false });
            }}
            ListHeaderComponent={(
              <ConversationHeader day={groups[0]?.day} quote={partnerId ? detail.summary : null}
                times={times} vehicles={vehicles} isLoadingMore={isLoadingMore}
                failed={detail.failed} onRetry={detail.retry}
                onDetail={id => {
                  if (room && partnerId) navigation.navigate('MoveRequest', { quoteRequestId: id, partnerId, roomId: room.roomId });
                }} />
            )}
            ListFooterComponent={payment && move ? (
              <PaymentCard payment={payment} company={target.name} movingDate={move.request.movingDate} vehicles={vehicles}
                onPay={quoteId => navigation.navigate('Payment', { quoteRequestId: move.request.quoteRequestId, quoteId })}
                onReceipt={() => navigation.navigate('EstimateDetail', { quoteRequestId: move.request.quoteRequestId })} />
            ) : null}
          />
        )}
        <View style={styles.header} pointerEvents="box-none">
          <BlurView tint="light" intensity={28} style={styles.blur} pointerEvents="none" />
          <RoundButton label="뒤로 가기" icon="back" onPress={leave} />
          <View style={styles.center} pointerEvents="none">
            <View style={styles.avatar}>
              <ChatAvatar name={target.name} uri={target.profileImageUrl} online={target.online} size={56} />
            </View>
            <View style={styles.tag}><Text style={styles.name} numberOfLines={1}>{target.name}</Text></View>
          </View>
          <RoundButton label="더 보기" icon="more" onPress={() => setMenu('menu')} />
        </View>

        {blocked ? (
          <View style={[styles.blocked, { paddingBottom: 12 + insets.bottom }]}>
            <Text style={styles.blockedText}>차단한 상대와는 메시지를 주고받을 수 없어요</Text>
            <TouchableOpacity accessibilityRole="button" style={styles.tag} onPress={() => setMenu('block')}>
              <Text style={styles.name}>차단 해제</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <MessageComposer
            enabled={ready} isSendingImages={isSending} paddingBottom={12 + (keyboard ? 0 : insets.bottom)}
            onSend={text => send(text, 'TEXT')} onPickImages={sendImages}
            onVoiceHelp={() => setNotice('메시지 입력란을 누른 후 기기의 키보드에서 음성 입력을 선택해 주세요.')}
          />
        )}
      </KeyboardAvoider>

      {menu && (
        <RoomMenu roomId={roomId} blockedByMe={blocked} initial={menu} onClose={() => setMenu(undefined)}
          onNotificationSettings={() => { setMenu(undefined); navigation.navigate('NotificationSettings'); }}
          onBlocked={detail.updateBlocked}
          onLeft={() => { setMenu(undefined); leave(); }} />
      )}
      {!!notice && <ActionSheet title="안내" description={notice} onClose={() => setNotice('')} />}
      {previewUri && (
        <ImageViewerModal visible onClose={() => setPreviewUri(undefined)} count={1}
          renderImage={(_, w, h) => (
            <Image source={{ uri: previewUri }} accessible accessibilityLabel="받은 사진" style={{ width: w, height: h * 0.85 }} contentFit="contain" cachePolicy="memory-disk" />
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
  name: font(15, 22, 'Medium'),
  blocked: { padding: 12, alignItems: 'center', gap: 8 },
  blockedText: { ...font(15, 22, 'Regular', '#666'), textAlign: 'center' },
  history: { paddingHorizontal: 16, paddingTop: 118, paddingBottom: 16, gap: 20 },
  error: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20 },
  errorText: font(20, 28, 'SemiBold'),
  previewSave: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 24 },
  saveText: font(14, 20, 'SemiBold', '#FFF'),
});
