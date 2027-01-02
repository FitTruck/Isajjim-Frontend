import React, { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { photoKey } from '../../../shared/lib/photoUrl';
import { PrimaryButton } from '../../../widgets/app-shell/MobileUI';
import PhotoPager from '../../../shared/ui/PhotoPager';
import { emptyPhotoNotice } from '../lib/emptyPhotos';
import { type Entry, type PhotoSource, type Row, rowsFor } from '../../../domain/inventory/inventory';
import InventoryGroups from '../../../widgets/truck-preview/InventoryGroups';
import InventoryList from '../../../widgets/truck-preview/InventoryList';
import InventoryPhoto from './InventoryPhoto';
import { entriesByPhoto } from '../lib/observations';
import type { Inventory } from '../hooks/useInventory';

const FADE = 16;

interface Props {
  inventory: Inventory;
  /** 이 기기에서 올린 사진. 서버 사진보다 먼저 보여 준다. */
  photos: PhotoSource[];
  /** 사진별이 아니라 전체 목록으로 보는 중 */
  grouped: boolean;
  onGroup: (grouped: boolean) => void;
  onNext: () => void;
}

/** 사진에서 찾은 이삿짐을 확인하고 수량과 이름을 고친다. */
export default function InventoryEditor({ inventory, photos, grouped, onGroup, onNext }: Props) {
  const {
    images,
    photoUrls,
    refreshPhotos,
    entries,
    busy,
    error,
    hasBoxes,
    renamed,
    patchEntries,
    changeQuantity,
    addBox,
  } = inventory;
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<Entry['furnitureId'] | null>(null);
  const [added, setAdded] = useState<Entry['furnitureId']>();
  const scroll = useRef<ScrollView>(null);
  const views = useMemo(() => entriesByPhoto(images), [images]);
  const rows = rowsFor(grouped ? entries : (views[current]?.furnitureList ?? []), grouped, true);
  const List = grouped ? InventoryGroups : InventoryList;
  const hasItems = entries.some(entry => entry.quantity > 0);
  const emptyNotice = emptyPhotoNotice(views);

  function add() {
    const id = addBox(current);
    setAdded(id);
    setSelected(id);
    requestAnimationFrame(() => scroll.current?.scrollToEnd());
  }

  function select(row: Row) {
    const id = row.entries[0].furnitureId;
    setSelected(prev => (prev === id ? null : id));
  }

  return (
    <>
      <View style={styles.segment}>
        {['사진별 확인', '전체 목록'].map((label, i) => {
          const chosen = grouped === (i === 1);
          return (
            <Pressable
              key={label}
              accessibilityRole="tab"
              accessibilityState={{ selected: chosen }}
              style={[styles.tab, chosen && styles.chosen]}
              onPress={() => {
                if (chosen) return;
                onGroup(i === 1);
                setSelected(null);
                setCurrent(0);
                setAdded(undefined);
                scroll.current?.scrollTo({ y: 0, animated: false });
              }}
            >
              <Text style={[styles.tabText, chosen && styles.chosenText]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {!!emptyNotice && (
        <Text accessibilityRole="alert" style={styles.emptyNotice}>
          {emptyNotice}
        </Text>
      )}
      <View style={styles.scrollArea}>
        <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
          {!grouped && (
            <PhotoPager
              count={images.length}
              onChange={index => {
                setCurrent(index);
                setSelected(null);
              }}
              renderPhoto={(index, width) => (
                <InventoryPhoto
                  width={width}
                  label={`${index + 1}번째 사진`}
                  image={{ ...views[index], imageUrl: photoUrls[index] }}
                  local={photos.find(photo => photo.firebaseUri === photoKey(images[index].imageUrl)) ?? photos[index]}
                  onExpired={refreshPhotos}
                  selected={selected}
                  onSelect={select}
                />
              )}
            />
          )}
          <View style={styles.list}>
            {!grouped && rows.some(row => (row.entries[0].evidence?.observations.length ?? 0) > 1) && (
              <Text style={styles.notice}>같은 짐은 여러 장에 찍혀도 한 번만 세요.</Text>
            )}
            <List
              rows={rows}
              selected={selected}
              onSelect={select}
              onChange={changeQuantity}
              busy={busy}
              grouped={grouped}
              autoFocusId={added}
              onRename={(row, value) => patchEntries(row.entries, { displayName: value })}
            />
            <Pressable accessibilityRole="button" style={styles.add} onPress={add}>
              <Image source={require('../../../../assets/figma/20618733bb0ca94c.svg')} style={{ width: 24, height: 24 }} />
              <Text style={styles.label}>추가</Text>
            </Pressable>
            {renamed && (
              <Text style={styles.notice}>
                {hasBoxes && '추가한 짐은 박스 단위로 계산해요. '}수정한 이름은 현재 견적 화면에서만 표시돼요.
              </Text>
            )}
          </View>
        </ScrollView>
        <LinearGradient colors={['#fff', '#ffffff00']} style={styles.fade} pointerEvents="none" />
      </View>
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      <View style={styles.footer} pointerEvents={busy ? 'none' : 'auto'}>
        <PrimaryButton label="다음" disabled={!hasItems} onPress={onNext} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  segment: {
    marginHorizontal: 16,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#ebebeb',
    padding: 2,
    flexDirection: 'row',
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 18 },
  chosen: { backgroundColor: '#fff' },
  tabText: { color: '#444', fontFamily: 'Pretendard-Medium', fontSize: 15, lineHeight: 22, letterSpacing: -0.15 },
  chosenText: { color: '#000', fontFamily: 'Pretendard-SemiBold' },
  emptyNotice: {
    marginTop: 8,
    marginHorizontal: 16,
    padding: 12,
    borderRadius: 16,
    backgroundColor: '#FFF0EC',
    color: '#AE381C',
    fontFamily: 'Pretendard-Medium',
    fontSize: 15,
    lineHeight: 22,
    letterSpacing: -0.15,
  },
  scrollArea: { flex: 1 },
  // 스크롤한 사진이 탭 바로 아래에서 직각으로 잘려 보이지 않게 흐려지며 사라지게 한다.
  fade: { position: 'absolute', top: 0, left: 0, right: 0, height: FADE },
  scroll: { paddingTop: FADE, paddingBottom: 10, gap: 8 },
  list: { gap: 12, paddingHorizontal: 16 },
  footer: { paddingVertical: 8, paddingHorizontal: 16 },
  add: {
    height: 52,
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#0000000d',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 26,
  },
  label: { fontFamily: 'Pretendard-SemiBold', fontSize: 17, lineHeight: 24, letterSpacing: -0.17, color: '#000' },
  notice: { fontFamily: 'Pretendard-Regular', fontSize: 14, color: '#666', textAlign: 'center', lineHeight: 20 },
  error: { fontFamily: 'Pretendard-Regular', fontSize: 15, color: '#a22100', textAlign: 'center' },
});
