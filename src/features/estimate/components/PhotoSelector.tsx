import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { UploadedImage } from '../../../domain/inventory/common';
import { releaseOriginals } from '../../../shared/ui/releaseOriginals';
import { PrimaryButton, RoundButton } from '../../../widgets/app-shell/MobileUI';
import PhotoPager from '../../../shared/ui/PhotoPager';

interface HeaderProps {
  dark: boolean;
  enabled: boolean;
  onBack: () => void;
  onNext: () => void;
}

export function PhotoHeader({ dark, enabled, onBack, onNext }: HeaderProps) {
  return (
    <View style={styles.bar}>
      {dark ? (
        <Pressable style={[styles.circle, styles.dark]} accessibilityLabel="닫기" accessibilityRole="button" onPress={onBack}>
          <Image source={require('../../../../assets/figma/815bc0a7603902d0.svg')} style={styles.icon} />
        </Pressable>
      ) : <RoundButton icon="back" label="뒤로" onPress={onBack} />}
      <View style={styles.heading}>
        <Text style={[styles.title, dark && styles.white]}>{dark ? '이삿짐 촬영' : '사진 선택'}</Text>
        <View style={styles.steps}>
          {Array.from({ length: 6 }, (_, i) => (
            <View key={i} style={[styles.step, { backgroundColor: dark ? 'white' : 'black', opacity: i ? dark ? 0.2 : 0.08 : 1 }]} />
          ))}
        </View>
      </View>
      <View style={{ width: 62 }}>
        {dark && !enabled ? (
          <View style={[styles.disabled, styles.dark]}><Text style={[styles.label, { color: '#FFFFFF99' }]}>다음</Text></View>
        ) : <PrimaryButton label="다음" onPress={onNext} height={48} disabled={!enabled} />}
      </View>
    </View>
  );
}

interface Props {
  review: boolean;
  photos: UploadedImage[];
  selected: UploadedImage[];
  onToggle: (image: UploadedImage) => void;
  onBack: () => void;
  onPick: () => void;
  onNext: () => void;
}

export default function PhotoSelector({ review, photos, selected, onToggle, onBack, onPick, onNext }: Props) {
  const [single, setSingle] = useState(false);
  const renderPhoto = (i: number) => {
    const image = photos[i];
    const checked = selected.includes(image);
    return (
      <Pressable
        style={styles.fill}
        accessibilityLabel={`사진 ${i + 1}`}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        onPress={() => onToggle(image)}
      >
        <Image source={{ uri: image.localUri }} style={StyleSheet.absoluteFill} onLoad={releaseOriginals} />
        <View style={[styles.check, single && styles.largeCheck, checked && styles.checked]}>
          {checked && <Image
            source={single ? require('../../../../assets/figma/0622ffa02a024f20.svg') : require('../../../../assets/figma/352562a03fd5530b.svg')}
            style={single ? styles.icon : styles.smallIcon}
          />}
        </View>
      </Pressable>
    );
  };
  const addButton = (
    <Pressable style={styles.circle} accessibilityRole="button" accessibilityLabel="사진 추가" onPress={onPick}>
      <Image source={require('../../../../assets/figma/20618733bb0ca94c.svg')} style={styles.icon} />
    </Pressable>
  );

  return (
    <>
      {review ? (
        <>
          <View style={styles.handle} />
          <View style={styles.bar}>
            <RoundButton icon="back" label="뒤로" onPress={onBack} />
            <Text style={styles.title}>사진 확인</Text>
            <View style={{ width: 48 }} />
          </View>
        </>
      ) : <PhotoHeader dark={false} enabled={!!selected.length} onBack={onBack} onNext={onNext} />}
      {single ? (
        <View style={styles.single}>
          <PhotoPager fullHeight count={photos.length} renderPhoto={renderPhoto} />
        </View>
      ) : (
        <ScrollView style={styles.fill} contentContainerStyle={styles.grid}>
          {photos.map((_, i) => <View key={i} style={styles.thumb}>{renderPhoto(i)}</View>)}
        </ScrollView>
      )}
      <View style={styles.bar}>
        {review ? (
          <>
            {addButton}
            <View style={styles.fill}>
              <PrimaryButton label={`${selected.length}개의 사진 선택`} onPress={onNext} disabled={!selected.length} height={48} />
            </View>
          </>
        ) : (
          <>
            <Pressable
              accessibilityLabel={single ? '격자로 보기' : '한 장씩 보기'}
              accessibilityRole="button"
              onPress={() => setSingle(!single)}
              style={styles.circle}
            >
              <Image source={single ? require('../../../../assets/figma/950afce6d12753ba.svg') : require('../../../../assets/figma/f548f7bec5f405ab.svg')} style={styles.icon} />
            </Pressable>
            <Text style={styles.label}>{selected.length}개의 사진 선택됨</Text>
            {addButton}
          </>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  icon: { width: 24, height: 24 },
  smallIcon: { width: 20, height: 20 },
  single: { flex: 1, paddingTop: 16 },
  bar: { flexDirection: 'row', paddingHorizontal: 16, height: 64, gap: 12, alignItems: 'center', justifyContent: 'space-between' },
  heading: { position: 'absolute', left: '50%', width: 160, marginLeft: -80, alignItems: 'center', gap: 6 },
  steps: { width: '100%', flexDirection: 'row', gap: 4 },
  step: { flex: 1, height: 4, borderRadius: 2 },
  title: { fontFamily: 'Pretendard-SemiBold', fontSize: 18, lineHeight: 26, letterSpacing: -0.18, color: '#000' },
  label: { fontFamily: 'Pretendard-SemiBold', fontSize: 17, lineHeight: 24, letterSpacing: -0.17, color: '#000' },
  white: { color: 'white' },
  circle: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24, borderWidth: 0.5, borderColor: '#dedede', backgroundColor: '#fafafa' },
  dark: { backgroundColor: '#FFFFFF1F', borderColor: '#FFFFFF26' },
  disabled: { height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24, borderWidth: 0.5 },
  handle: { width: 58, height: 4, borderRadius: 2, backgroundColor: '#ccc', alignSelf: 'center', marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 8 },
  thumb: { flexGrow: 1, flexBasis: '47%', maxWidth: '49%', aspectRatio: 0.75, overflow: 'hidden', borderRadius: 12 },
  check: { position: 'absolute', width: 32, height: 32, right: 10, top: 10, borderRadius: 20, borderWidth: 2, borderColor: 'white', justifyContent: 'center', alignItems: 'center', backgroundColor: '#0002' },
  largeCheck: { width: 40, height: 40, right: 18, top: 18 },
  checked: { backgroundColor: '#ff480e' },
});
