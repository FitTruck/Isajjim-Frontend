import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator, View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { RootStackParamList } from '../../../shared/navigation/navigation';
import { ChatRoom } from '../../../domain/chat/chat';
import { useChatRooms } from '../hooks/useChatRooms';
import { ActionSheet } from '../../../shared/ui/AccountUI';
import { PageLoading, PageState } from '../../../shared/ui/PageState';
import { font } from '../../../shared/theme/typography';
import ChatAvatar from '../components/ChatAvatar';
import {
  formatTime, hideRooms, matchesRoom, preview, searchHint, searchHistory,
} from '../lib/roomList';

type Props = NativeStackScreenProps<RootStackParamList, 'MyChat'>;

export default function MyChat({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { visible, state, setHidden, retry } = useChatRooms();
  const [search, setSearch] = useState('');
  const [history, setHistory] = useState<Record<number, string> | 'idle' | 'loading' | 'error'>('idle');
  const currentSearch = useRef<AbortController | null>(null);
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const [confirm, setConfirm] = useState<ChatRoom[]>([]);
  const [removal, setRemoval] = useState<'idle' | 'busy' | 'failed'>('idle');

  useFocusEffect(useCallback(() => () => {
    currentSearch.current?.abort();
    setHistory(previous => previous === 'loading' ? 'idle' : previous);
  }, []));

  const query = search.trim().toLowerCase();
  const hits = typeof history === 'string' ? {} : history;
  const filtered = visible.filter(room => matchesRoom(room, query) || hits[room.roomId]);

  const changeSearch = (text: string) => {
    currentSearch.current?.abort();
    setHistory('idle');
    setSelected([]);
    setSearch(text);
  };

  const submitSearch = async () => {
    if (!query || history === 'loading') return;
    const controller = new AbortController();
    currentSearch.current = controller;
    setSelected([]);
    setHistory('loading');
    try {
      const matches = await searchHistory(visible, query, controller.signal);
      if (!controller.signal.aborted) setHistory(matches);
    } catch {
      if (!controller.signal.aborted) setHistory('error');
    }
  };

  const hasRooms = state === 'loaded' && visible.length > 0;
  const checkedRooms = filtered.filter(r => selected.includes(r.roomId));
  const edit = () => {
    if (checkedRooms.length) {
      setConfirm(checkedRooms);
    } else {
      setSelected([]);
      setEditing(!editing);
    }
  };

  const remove = async () => {
    if (removal === 'busy') return;
    setRemoval('busy');
    try {
      setHidden(await hideRooms(confirm));
      setEditing(false);
      changeSearch('');
      setRemoval('idle');
    } catch {
      setRemoval('failed');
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
          {hasRooms && (
            <TouchableOpacity accessibilityRole="button" style={styles.chip} onPress={edit}>
              <Text style={[styles.action, checkedRooms.length > 0 && styles.danger]}>
                {checkedRooms.length ? '선택 삭제' : editing ? '완료' : '편집'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
        {state === 'loading' ? <PageLoading /> : hasRooms ? (
          <>
            <View style={styles.search}>
              <Image source={require('../../../../assets/figma/17d05443e65d8dda.svg')} style={{ width: 24, height: 24 }} />
              <TextInput
                style={styles.input} value={search} onChangeText={changeSearch} selectionColor="#FF480E"
                returnKeyType="search" onSubmitEditing={submitSearch} accessibilityHint="검색을 누르면 이전 대화도 찾아요"
                placeholder="업체명 또는 대화 내용 검색" placeholderTextColor="#888" accessibilityLabel="채팅 검색"
              />
              {!!search && (
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="검색어 지우기" hitSlop={8}
                  style={styles.clear} onPress={() => changeSearch('')}>
                  <Image source={require('../../../../assets/figma/ec8b67029ed63005.svg')} style={{ width: 16, height: 16 }} />
                </TouchableOpacity>
              )}
            </View>
            <FlatList
              data={filtered} extraData={selected} keyExtractor={item => String(item.roomId)}
              style={styles.flex} contentContainerStyle={{ flexGrow: 1, paddingBottom: 100 + insets.bottom }}
              keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
              ItemSeparatorComponent={() => <View style={styles.divider} />}
              ListFooterComponent={history === 'loading' ? (
                <ActivityIndicator style={{ marginTop: 16 }} color="#FF480E" accessibilityLabel="이전 대화 검색 중" />
              ) : history === 'error' ? (
                <PageState title="이전 대화를 검색하지 못했어요" description="연결을 확인하고 다시 시도해 주세요"
                  action="다시 시도" onAction={submitSearch} />
              ) : typeof history === 'object' ? (
                <Text style={styles.searchHint}>{searchHint}</Text>
              ) : null}
              ListEmptyComponent={history !== 'loading' && history !== 'error' ? (
                <PageState icon="search48" title="검색 결과가 없어요" description="업체명이나 메시지를 다시 확인해 주세요" />
              ) : null}
              renderItem={({ item }) => {
                const checked = selected.includes(item.roomId);
                return (
                  <TouchableOpacity style={styles.row} onPress={() => open(item)}
                    accessibilityRole={editing ? 'checkbox' : 'button'}
                    accessibilityState={editing ? { checked } : {}}>
                    {editing && (
                      <View style={[styles.check, checked && styles.selected]}>
                        <Image source={require('../../../../assets/figma/5aad3c7962cb8ed5.svg')} style={{ width: 16, height: 16 }} />
                      </View>
                    )}
                    <ChatAvatar name={item.target.name} uri={item.target.profileImageUrl} size={62} online={item.target.online} />
                    <View style={styles.details}>
                      <View style={styles.line}>
                        <Text style={styles.name} numberOfLines={1}>{item.target.name}</Text>
                        <Text style={styles.time}>{formatTime(item.lastMessageAt)}</Text>
                      </View>
                      <View style={styles.line}>
                        <Text style={styles.message} numberOfLines={2}>{hits[item.roomId] ?? preview(item.lastMessageContent)}</Text>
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
              <PageState title="채팅을 불러오지 못했어요" description={'일시적인 문제가 발생했어요. 잠시 후\n다시 시도해 주세요.'}
                action="다시 시도" onAction={retry} />
            ) : (
              <>
                <Image source={require('../../../../assets/figma/b27206f457630f83.svg')} style={{ width: 48, height: 48, marginBottom: 16 }} />
                <Text style={styles.stateTitle}>아직 대화가 없어요</Text>
                <Text style={styles.hint}>이사업체와 나눈 대화가 여기에 표시돼요</Text>
              </>
            )}
          </View>
        )}
      </View>
      {confirm.length > 0 ? (
        <ActionSheet title={confirm.length + '개 채팅을 삭제할까요?'} destructive confirm="삭제"
          description={'내 목록에서만 사라지고\n새 메시지가 오면 다시 보여요'}
          busy={removal === 'busy'} onClose={() => setConfirm([])} onConfirm={remove} />
      ) : removal === 'failed' ? (
        <ActionSheet title="채팅을 삭제하지 못했어요" description="잠시 후 다시 시도해 주세요" onClose={() => setRemoval('idle')} />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { flex: 1, backgroundColor: '#FFF' },
  container: { width: '100%', maxWidth: 620, alignSelf: 'center', flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, minHeight: 64 },
  title: font(24, 32, 'Bold'),
  chip: {
    backgroundColor: '#F8F8F8', borderColor: '#E5E5E5', borderWidth: 1, minHeight: 48, paddingHorizontal: 15,
    justifyContent: 'center', borderRadius: 99, boxShadow: '0 8px 15px #00000005',
  },
  action: font(17, 24, 'Medium'),
  danger: { color: '#FF383C' },
  search: { flexDirection: 'row', gap: 10, alignItems: 'center', marginHorizontal: 16, marginVertical: 8, backgroundColor: '#F2F2F2', padding: 12, borderRadius: 12 },
  input: { ...font(17, 24), flex: 1, padding: 0 },
  searchHint: { ...font(13, 18, 'Regular', '#666'), textAlign: 'center', marginVertical: 12 },
  clear: { padding: 4, borderRadius: 12, backgroundColor: '#0000000D' },
  row: { padding: 16, gap: 12, flexDirection: 'row', alignItems: 'center' },
  check: { borderRadius: 8, backgroundColor: '#DDD', padding: 4 },
  selected: { backgroundColor: '#FF480E' },
  details: { flex: 1, gap: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { ...font(17, 24, 'Medium'), flex: 1 },
  time: font(15, 22, 'Regular', '#888'),
  message: { ...font(15, 22, 'Regular', '#666'), flex: 1, minHeight: 44 },
  badge: { backgroundColor: '#FF480E', minWidth: 28, height: 28, paddingHorizontal: 8, borderRadius: 99, justifyContent: 'center', alignItems: 'center' },
  count: font(15, 22, 'SemiBold', '#FFF'),
  divider: { height: 1, backgroundColor: '#F2F2F2', marginLeft: 90, marginRight: 16 },
  state: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  stateTitle: font(20, 28, 'SemiBold', '#444'),
  hint: { ...font(16, 24, 'Regular', '#666'), textAlign: 'center' },
});
