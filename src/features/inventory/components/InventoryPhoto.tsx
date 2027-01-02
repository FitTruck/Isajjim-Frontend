import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { RemotePhoto } from '../../../shared/ui/RemotePhoto';
import { releaseOriginals } from '../../../shared/ui/releaseOriginals';
import { Entry, InventoryImage, PhotoSource, Row, rowsFor } from '../../../domain/inventory/inventory';
import { NEUTRAL_BADGE } from '../../../widgets/truck-preview/InventoryList';
import { photoMarkers } from '../lib/photoMarkers';

interface Props {
  width: number;
  image: InventoryImage;
  local?: PhotoSource;
  selected: Entry['furnitureId'] | null;
  onSelect: (row: Row) => void;
  label?: string;
  onExpired: () => void;
}

export default function InventoryPhoto({ width, image, local, selected, onSelect, label, onExpired }: Props) {
  const [remote, setRemote] = useState(false);
  const [natural, setNatural] = useState<{ width: number; height: number }>();
  const height = width * 4 / 3;
  const { width: sourceWidth, height: sourceHeight } = natural ?? local ?? {};
  const localUri = remote ? undefined : local?.localUri;
  const rows = rowsFor(image.furnitureList ?? [], false);
  const markers = photoMarkers(rows, { width, height, sourceWidth, sourceHeight }, selected);
  return (
    <>
      <RemotePhoto
        uri={localUri || image.imageUrl} accessible={!!label} accessibilityLabel={label} style={StyleSheet.absoluteFill} contentFit="contain"
        onFail={() => localUri ? setRemote(true) : onExpired()}
        onLoad={e => {
          setNatural({ width: e.source.width, height: e.source.height });
          releaseOriginals();
        }}
      />
      {markers.map(({ row, left, top, width: markerWidth, showName }) => {
        const { furnitureId } = row.entries[0];
        return (
          <Pressable
            key={furnitureId}
            accessibilityRole="button"
            accessibilityState={{ selected: selected === furnitureId }}
            aria-pressed={selected === furnitureId}
            accessibilityLabel={`${row.number}번 ${row.name}`}
            hitSlop={2}
            onPress={() => onSelect(row)}
            style={[styles.marker, {
              left, top, width: markerWidth, zIndex: selected === furnitureId ? 2 : 1,
            }]}
          >
            <View style={[styles.badge, { backgroundColor: NEUTRAL_BADGE }]}><Text style={styles.number}>{row.number}</Text></View>
            {showName && <Text numberOfLines={1} style={styles.name}>{row.name}</Text>}
          </Pressable>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  marker: { position: 'absolute', borderRadius: 6, flexDirection: 'row', backgroundColor: '#0006', alignItems: 'center', overflow: 'hidden', boxShadow: '0 0 4px #0005' },
  badge: { minWidth: 24, height: 24, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  number: { fontFamily: 'Pretendard-SemiBold', color: '#fff', fontSize: 14, lineHeight: 16, letterSpacing: -0.14 },
  name: { color: '#fff', fontFamily: 'Pretendard-Medium', fontSize: 15, lineHeight: 20, letterSpacing: -0.15, paddingHorizontal: 5, flexShrink: 1 },
});
