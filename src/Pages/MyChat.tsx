import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { RootStackParamList } from '../types/navigation';
import { ChatRoom } from '../types/chat';
import { getRooms } from '../api/chatApi';
import { chatSocket } from '../api/chatSocket';
import { getMyUserId } from '../auth/tokenStorage';
import { AccountTabs, ActionSheet } from '../components/common/AccountUI';
import ChatAvatar from '../components/MyChatPage/ChatAvatar';
import {
  filterRooms, formatTime, HiddenRooms, hideRooms, preview, readHiddenRooms,
} from '../components/MyChatPage/roomList';

export type { ChatItemData } from '../context/EstimateContext';

type Props = NativeStackScreenProps<RootStackParamList, 'MyChat'>;

export default function MyChat({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [hidden, setHidden] = useState<HiddenRooms>({});
  const [search, setSearch] = useState('');
  const [state, setState] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [revision, setRevision] = useState(0);
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const [confirm, setConfirm] = useState<ChatRoom[]>([]);
  const [failure, setFailure] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    Promise.all([getRooms(), readHiddenRooms()]).then(([data, stored]) => {
      if (!active) return;
      setRooms(data);
      setHidden(stored);
      setState('loaded');
      const id = getMyUserId();
      if (!id) return;
      unsubscribe = chatSocket.subscribe('/sub/user/' + id, update => {
        const { roomId, lastMessageContent, lastMessageAt, unreadCount } = update;
        if (!data.some(r => r.roomId === roomId)) {
          setRevision(n => n + 1);
          return;
        }
        setRooms(current => current.map(r => r.roomId === roomId
          ? { ...r, lastMessageContent, lastMessageAt, unreadCount }
          : r
        ).sort((a, b) => Date.parse(b.lastMessageAt ?? '') - Date.parse(a.lastMessageAt ?? '')));
      });
    }).catch(() => { if (active) setState('error'); });
    return () => { active = false; unsubscribe?.(); };
  }, [revision]));

  const visible = filterRooms(rooms, hidden);
  const filtered = search ? filterRooms(visible, hidden, search) : visible;
  const hasRooms = state === 'loaded' && visible.length > 0;
  const edit = () => {
    if (selected.length) {
      setConfirm(visible.filter(r => selected.includes(r.roomId)));
    } else {
      setEditing(!editing);
    }
  };

  const remove = async () => {
    try {
      setHidden(await hideRooms(confirm));
      setEditing(false);
      setSelected([]);
      setSearch('');
    } catch {
      setFailure(true);
    } finally {
      setConfirm([]);
    }
  };

  const open = (room: ChatRoom) => {
    if (editing) {
      setSelected(prev => prev.includes(room.roomId)
        ? prev.filter(id => id !== room.roomId) : [...prev, room.roomId]);
      return;
    }
    navigation.navigate('ChatRoom', {
      roomId: room.roomId, targetName: room.target.name, targetProfileImageUrl: room.target.profileImageUrl,
    });
  };

  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>채팅</Text>
          <TouchableOpacity accessibilityRole="button" style={styles.chip} disabled={!hasRooms} onPress={edit}>
            <Text style={[styles.action, selected.length > 0 && styles.danger]}>
              {selected.length ? '선택 삭제' : editing ? '완료' : '편집'}
            </Text>
          </TouchableOpacity>
        </View>
        {state === 'loading' ? <ActivityIndicator style={styles.flex} color="#FF480E" /> : hasRooms ? (
          <>
            <View style={styles.search}>
              <Image source={require('../../assets/figma/17d05443e65d8dda.svg')} style={{ width: 24, height: 24 }} />
              <TextInput
                style={styles.input} value={search} onChangeText={setSearch} clearButtonMode="while-editing"
                placeholder="업체명 또는 대화 내용 검색" placeholderTextColor="#888" accessibilityLabel="채팅 검색"
              />
            </View>
            <FlatList
              data={filtered} extraData={selected} keyExtractor={item => String(item.roomId)}
              style={styles.flex} contentContainerStyle={{ paddingBottom: 100 + insets.bottom }}
              keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
              ItemSeparatorComponent={() => <View style={styles.divider} />}
              ListEmptyComponent={<Text style={[styles.hint, { marginTop: 48 }]}>검색 결과가 없어요</Text>}
              renderItem={({ item }) => {
                const checked = selected.includes(item.roomId);
                return (
                  <TouchableOpacity style={styles.row} onPress={() => open(item)}
                    accessibilityRole={editing ? 'checkbox' : 'button'}
                    accessibilityState={editing ? { checked } : {}}>
                    {editing && (
                      <View style={[styles.check, checked && styles.selected]}>
                        <Image source={require('../../assets/figma/5aad3c7962cb8ed5.svg')} style={{ width: 16, height: 16 }} />
                      </View>
                    )}
                    <ChatAvatar name={item.target.name} uri={item.target.profileImageUrl} size={62} online={item.target.online} />
                    <View style={styles.details}>
                      <View style={styles.line}>
                        <Text style={styles.name} numberOfLines={1}>{item.target.name}</Text>
                        <Text style={styles.time}>{formatTime(item.lastMessageAt)}</Text>
                      </View>
                      <View style={styles.line}>
                        <Text style={styles.message} numberOfLines={2}>{preview(item.lastMessageContent)}</Text>
                        {!editing && item.unreadCount > 0 && (
                          <View style={styles.badge}>
                            <Text style={styles.count}>{item.unreadCount > 99 ? '99+' : item.unreadCount}</Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              }}
            />
          </>
        ) : (
          <View style={[styles.state, { paddingBottom: 70 + insets.bottom }]}>
            {state === 'error' ? (
              <>
                <Text style={styles.stateTitle}>채팅을 불러오지 못했어요</Text>
                <Text style={styles.hint}>{'일시적인 문제가 발생했어요. 잠시 후\n다시 시도해 주세요.'}</Text>
                <TouchableOpacity accessibilityRole="button" style={[styles.chip, styles.retry]}
                  onPress={() => { setState('loading'); setRevision(n => n + 1); }}>
                  <Text style={styles.action}>다시 시도</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Image source={require('../../assets/figma/b27206f457630f83.svg')} style={{ width: 48, height: 48, marginBottom: 16 }} />
                <Text style={[styles.stateTitle, { color: '#444' }]}>아직 대화가 없어요</Text>
                <Text style={styles.hint}>이사업체와 나눈 대화가 여기에 표시돼요</Text>
              </>
            )}
          </View>
        )}
      </View>
      <AccountTabs active="chat" />
      {confirm.length > 0 && (
        <ActionSheet title={confirm.length + '개 채팅을 삭제할까요?'} destructive confirm="선택 삭제"
          description={'이 기기의 목록에서만 사라져요.\n새 메시지가 오면 다시 표시돼요.'}
          onClose={() => setConfirm([])} onConfirm={remove} />
      )}
      {failure && <ActionSheet title="채팅을 삭제하지 못했어요" onClose={() => setFailure(false)} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { flex: 1, backgroundColor: '#FFF' },
  container: { width: '100%', maxWidth: 620, alignSelf: 'center', flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, minHeight: 64 },
  title: { fontFamily: 'Pretendard-Bold', fontSize: 24, lineHeight: 32, letterSpacing: -0.24 },
  chip: {
    backgroundColor: '#F8F8F8', borderColor: '#E5E5E5', borderWidth: 1, minHeight: 48, paddingHorizontal: 15,
    justifyContent: 'center', borderRadius: 99, boxShadow: '0 8px 15px #00000005',
  },
  action: { fontFamily: 'Pretendard-Medium', fontSize: 17, lineHeight: 24, letterSpacing: -0.17 },
  danger: { color: '#FF383C' },
  search: { flexDirection: 'row', gap: 10, alignItems: 'center', marginHorizontal: 16, marginVertical: 8, backgroundColor: '#F2F2F2', padding: 12, borderRadius: 12 },
  input: { flex: 1, padding: 0, fontFamily: 'Pretendard-Regular', fontSize: 17, lineHeight: 24, letterSpacing: -0.17 },
  row: { padding: 16, gap: 12, flexDirection: 'row', alignItems: 'center' },
  check: { borderRadius: 8, backgroundColor: '#DDD', padding: 4 },
  selected: { backgroundColor: '#FF480E' },
  details: { flex: 1, gap: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, fontFamily: 'Pretendard-Medium', fontSize: 17, lineHeight: 24, letterSpacing: -0.17 },
  time: { fontFamily: 'Pretendard-Regular', fontSize: 15, color: '#888', lineHeight: 22, letterSpacing: -0.15 },
  message: { flex: 1, minHeight: 44, fontFamily: 'Pretendard-Regular', fontSize: 15, lineHeight: 22, color: '#666', letterSpacing: -0.15 },
  badge: { backgroundColor: '#FF480E', minWidth: 28, height: 28, paddingHorizontal: 7, borderRadius: 99, justifyContent: 'center', alignItems: 'center' },
  count: { fontFamily: 'Pretendard-SemiBold', fontSize: 15, color: '#FFF', letterSpacing: -0.15 },
  divider: { height: 1, backgroundColor: '#F2F2F2', marginLeft: 90, marginRight: 16 },
  state: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  stateTitle: { fontFamily: 'Pretendard-SemiBold', fontSize: 20, lineHeight: 28, letterSpacing: -0.2 },
  hint: { fontFamily: 'Pretendard-Regular', fontSize: 16, lineHeight: 24, color: '#666', textAlign: 'center', letterSpacing: -0.16 },
  retry: { marginTop: 16, minHeight: 44, paddingHorizontal: 14 },
});
