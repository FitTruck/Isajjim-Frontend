import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { UploadedImage } from '../../types/common';
import { Entry, InventoryImage, Row, rowsFor } from './inventory';

interface Props {
  width: number;
  image: InventoryImage;
  local?: UploadedImage;
  selected: Entry['furnitureId'] | null;
  onSelect: (row: Row) => void;
}

export default function InventoryPhoto({ width, image, local, selected, onSelect }: Props) {
  const [remote, setRemote] = useState(false);
  const [natural, setNatural] = useState<{ width: number; height: number }>();
  const height = width * 4 / 3;
  const source = natural ?? local;
  const aspect = source && source.width && source.height ? source.width / source.height : 0.75;
  // Keep the whole room visible so even objects at the edges remain selectable.
  const displayWidth = Math.min(width, height * aspect);
  const displayHeight = displayWidth / aspect;
  const uri = remote ? image.imageUrl : local?.localUri || image.imageUrl;
  const rows = rowsFor(image.furnitureList ?? [], false);
  return (
    <>
      <Image
        source={{ uri }} style={StyleSheet.absoluteFill} contentFit="contain"
        onError={() => setRemote(true)}
        onLoad={e => setNatural({ width: e.source.width, height: e.source.height })}
      />
      {!!source?.width && !!source.height && rows.map(row => {
        const { centerX, centerY, furnitureId } = row.entries[0];
        if (centerX == null || centerY == null) return null;
        const x = (width - displayWidth) / 2 + displayWidth * centerX / source.width;
        const y = (height - displayHeight) / 2 + displayHeight * centerY / source.height;
        const visible = selected === null || selected === furnitureId;
        const maxWidth = visible ? Math.min(150, row.name.length * 15 + 34) : 24;
        return (
          <Pressable
            key={furnitureId}
            accessibilityRole="button"
            accessibilityLabel={`${row.number}번 ${row.name}`}
            hitSlop={5}
            onPress={() => onSelect(row)}
            style={[styles.marker, {
              left: Math.max(0, Math.min(width - maxWidth, x - maxWidth / 2)),
              top: Math.max(0, Math.min(height - 24, y - 12)),
              maxWidth, zIndex: selected === furnitureId ? 2 : 1,
            }]}
          >
            <View style={[styles.badge, { backgroundColor: row.color }]}><Text style={styles.number}>{row.number}</Text></View>
            {visible && <Text numberOfLines={1} style={styles.name}>{row.name}</Text>}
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
