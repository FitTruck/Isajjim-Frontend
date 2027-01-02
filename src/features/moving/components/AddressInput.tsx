import React, { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Field } from '../../../shared/ui/MoveControls';
import PostcodeResults from './PostcodeResults';
import LocationSheet from './LocationSheet';

interface Props {
  label: string;
  address: string | null;
  alternate?: string;
  onSelect: (address: string, alternate?: string) => void;
  locating: boolean;
  onLocatingChange: (locating: boolean) => void;
}

type SearchState = 'idle' | 'results' | 'empty' | 'error';

export default function AddressInput({ label, address, alternate, onSelect, locating, onLocatingChange }: Props) {
  const [query, setQuery] = useState(address ?? '');
  const [state, setState] = useState<SearchState>('idle');
  const keyword = query.trim();
  const matchesSaved = address && [address, alternate].some(text => text?.includes(keyword));

  const search = () => {
    if (!keyword) return;
    Keyboard.dismiss();
    setState('results');
  };

  return (
    <View style={styles.container}>
      <View style={styles.search}>
        {state !== 'results' && (
          <Field
            placeholder="도로명, 건물명 지번으로 검색" value={query} autoFocus={!address}
            onChangeText={text => { setState('idle'); setQuery(text); }}
            onSubmitEditing={search} onSearch={search} returnKeyType="search" maxLength={100}
          />
        )}
        <Pressable
          accessibilityRole="button" style={({ pressed }) => [styles.current, pressed && styles.pressed]}
          onPress={() => { Keyboard.dismiss(); onLocatingChange(true); }}
        >
          <Image source={require('../../../../assets/figma/713f1f2e8df1ab09.svg')} style={styles.crosshair} />
          <Text style={styles.currentText}>현재 위치로 찾기</Text>
        </Pressable>
      </View>
      {state === 'idle' && !!matchesSaved && (
        <Pressable
          accessibilityRole="button" onPress={() => onSelect(address, alternate)}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <Text style={styles.address}>{address}</Text>
          {!!alternate && <Text style={styles.alias}>{alternate}</Text>}
        </Pressable>
      )}
      {state === 'idle' && !!keyword && !matchesSaved && (
        <Pressable accessibilityRole="button" onPress={search}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
          <Text style={styles.address} numberOfLines={1}>{keyword}</Text>
          <Text style={styles.alias}>도로명 · 지번 주소 검색</Text>
        </Pressable>
      )}
      {state === 'results' && (
        <PostcodeResults
          query={keyword} onSelect={onSelect}
          onEmpty={term => { setQuery(term); setState('empty'); }}
          onError={() => setState('error')}
        />
      )}
      {(state === 'empty' || state === 'error') && (
        <View style={styles.empty} accessibilityLiveRegion="polite">
          <Image source={require('../../../../assets/figma/c506e5a8d05c4d8a.svg')} style={styles.emptyIcon} />
          <Text style={styles.emptyTitle}>{state === 'empty' ? '검색 결과가 없어요' : '주소 검색을 불러오지 못했어요'}</Text>
          {state === 'empty'
            ? <Text style={styles.emptyHint}>주소를 다시 확인해주세요</Text>
            : <Pressable accessibilityRole="button" onPress={search}><Text style={styles.emptyHint}>다시 시도하기</Text></Pressable>}
        </View>
      )}
      {locating && <LocationSheet label={label} onClose={() => onLocatingChange(false)} onSelect={onSelect} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  search: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 8, gap: 18 },
  current: {
    minHeight: 48, flexDirection: 'row', borderRadius: 12, backgroundColor: '#f1f1f1',
    gap: 8, justifyContent: 'center', alignItems: 'center',
  },
  crosshair: { width: 24, height: 24 },
  currentText: { fontFamily: 'Pretendard-SemiBold', fontSize: 17, lineHeight: 24, letterSpacing: -0.17 },
  row: { padding: 16, gap: 4, borderBottomWidth: 1, borderColor: '#f1f1f1' },
  pressed: { backgroundColor: '#eaeaea' },
  address: { fontFamily: 'Pretendard-Medium', fontSize: 17, lineHeight: 24, letterSpacing: -0.17 },
  alias: { fontFamily: 'Pretendard-Regular', fontSize: 15, lineHeight: 20, color: '#666', letterSpacing: -0.15 },
  empty: { height: 264, justifyContent: 'center', alignItems: 'center', gap: 4 },
  emptyIcon: { width: 48, height: 48, marginBottom: 16 },
  emptyTitle: { fontFamily: 'Pretendard-SemiBold', fontSize: 20, lineHeight: 28, color: '#444', letterSpacing: -0.2 },
  emptyHint: { fontFamily: 'Pretendard-Regular', fontSize: 16, lineHeight: 24, color: '#666', letterSpacing: -0.16 },
});
