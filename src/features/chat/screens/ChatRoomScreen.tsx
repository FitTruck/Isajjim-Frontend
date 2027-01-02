import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  ActivityIndicator, FlatList, Keyboard, Platform,
  StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { ScrollView } from 'react-native';
import { useEstimate } from '../../estimate/model/EstimateContext';
import { RootStackParamList } from '../../../shared/navigation/navigation';
import { ChatMessage } from '../../../domain/chat/chat';
import { MESSAGE_PAGE_SIZE } from '../api/chatApi';
import { chatSocket } from '../api/chatSocket';
import { getMyUserId } from '../../../shared/session/tokenStorage';
import KeyboardAvoider from '../../../shared/ui/KeyboardAvoider';
import { ActionSheet } from '../../../shared/ui/AccountUI';
import { groupMessages, MessageGroup } from '../../../domain/chat/conversation';
import { addUnsent, getUnsent, removeUnsent, subscribeUnsent } from '../model/unsentMessages';
import { useChatMessages } from '../hooks/useChatMessages';
import ChatHeader from '../components/ChatHeader';
import { chatTag } from '../lib/chatTag';
import MessageBubble from '../../../widgets/conversation/MessageBubble';
import MessageComposer from '../components/MessageComposer';
import ConversationHeader from '../components/ConversationHeader';
import PaymentCard from '../components/PaymentCard';
import PhotoViewer from '../components/PhotoViewer';
import RoomMenu from '../components/RoomMenu';
import { chatPayment, partnerIdOf } from '../lib/chatPayment';
import { usePhotoSending } from '../hooks/usePhotoSending';
import { useRoomDetail } from '../hooks/useRoomDetail';
import { font } from '../../../shared/theme/typography';
import { dateKey } from '../../../domain/moving/moveDetails';
import { vehicleText } from '../../../domain/moving/moveText';
import { goBackOr } from '../../../shared/navigation/goBackOr';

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
  const [previewUri, setPreviewUri] = useState<string>();
  const [menu, setMenu] = useState<'menu' | 'block'>();
  const [notice, setNotice] = useState('');
  const list = useRef<FlatList<MessageGroup>>(null);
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
    const show = Keyboard.addListener('keyboardDidShow', () => list.current?.scrollToEnd({ animated: true }));
    return () => show.remove();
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

  const { isSending, sendPhotos } = usePhotoSending({
    active: isFocused,
    onUploaded: url => { if (navigation.isFocused()) send(url, 'IMAGE'); },
    onFail: () => setNotice('사진을 보내지 못했어요. 다시 시도해 주세요.'),
  });

  const leave = () => {
    goBackOr(navigation, 'MyChat');
  };

  const ready = status === 'loaded' && isFocused;
  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <KeyboardAvoider style={styles.container} bottomInset={insets.bottom}>
        {status === 'loading' ? <ActivityIndicator style={styles.flex} color="#FF480E" /> : status === 'error' ? (
          <View style={styles.error}>
            <Text style={styles.errorText}>채팅방을 불러오지 못했어요</Text>
            <TouchableOpacity accessibilityRole="button" style={chatTag.box} onPress={chat.retry}>
              <Text style={chatTag.text}>다시 시도</Text>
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
        <ChatHeader target={target} onBack={leave} onMenu={() => setMenu('menu')} />

        {blocked ? (
          <View style={[styles.blocked, { paddingBottom: 12 + insets.bottom }]}>
            <Text style={styles.blockedText}>차단한 상대와는 메시지를 주고받을 수 없어요</Text>
            <TouchableOpacity accessibilityRole="button" style={chatTag.box} onPress={() => setMenu('block')}>
              <Text style={chatTag.text}>차단 해제</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <MessageComposer
            enabled={ready} isSendingImages={isSending} paddingBottom={12 + insets.bottom}
            onSend={text => send(text, 'TEXT')} onPickImages={() => { if (roomId) void sendPhotos(); }}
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
      {previewUri && <PhotoViewer uri={previewUri} onClose={() => setPreviewUri(undefined)} onNotice={setNotice} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { flex: 1, backgroundColor: '#FFF' },
  container: { flex: 1, width: '100%', maxWidth: 620, alignSelf: 'center' },
  blocked: { padding: 12, alignItems: 'center', gap: 8 },
  blockedText: { ...font(15, 22, 'Regular', '#666'), textAlign: 'center' },
  history: { paddingHorizontal: 16, paddingTop: 118, paddingBottom: 16, gap: 20 },
  error: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20 },
  errorText: font(20, 28, 'SemiBold'),
});
