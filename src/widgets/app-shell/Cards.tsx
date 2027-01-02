import React, { ReactNode, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { LocationInfo } from '../../domain/estimate/request';
import { Avatar } from '../../shared/ui/AccountUI';
import { Icon } from '../../shared/ui/Icon';
import ImageViewerModal from '../../shared/ui/ImageViewerModal';
import { MobileHeader } from './MobileUI';
import { RemotePhoto, useRetry } from '../../shared/ui/RemotePhoto';
import { font } from '../../shared/theme/typography';

interface ScreenProps {
  title: string;
  onBack: () => void;
  footer?: ReactNode;
  white?: boolean;
  children: ReactNode;
}

export function CardScreen({ title, onBack, footer, white, children }: ScreenProps) {
  return (
    <SafeAreaView style={[styles.page, white && { backgroundColor: '#FFF' }]}>
      <View style={styles.container}>
        <MobileHeader title={title} onBack={onBack} />
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
        {footer && <View style={styles.footer}>{footer}</View>}
      </View>
    </SafeAreaView>
  );
}

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.card}>
      {!!title && <Text style={font(20, 28, 'SemiBold')}>{title}</Text>}
      {children}
    </View>
  );
}

export function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={font(15, 22, 'Regular', '#666')}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const badges = {
  open: { label: '견적 받는 중', color: '#FF480E', backgroundColor: '#FF480E1F' },
  draft: { label: '작성 중', color: '#666', backgroundColor: '#EEE' },
  reserved: { label: '예약 확정', color: '#0088FF', backgroundColor: '#0088FF29' },
  completed: { label: '이사 완료', color: '#34C759', backgroundColor: '#34C75929' },
  canceled: { label: '취소됨', color: '#666', backgroundColor: '#EEE' },
} as const;
export type MoveStatus = keyof typeof badges;

export function StatusLine({ status, note }: { status: MoveStatus; note?: string }) {
  const { label, color, backgroundColor } = badges[status];
  return (
    <View style={styles.row}>
      <Text style={[styles.badge, { color, backgroundColor }]}>{label}</Text>
      {!!note && <Text style={[styles.value, font(15, 22, 'Regular', '#666')]} numberOfLines={1}>{note}</Text>}
    </View>
  );
}

export function RouteTitle({ from, to }: { from: string; to: string }) {
  return (
    <View style={styles.route}>
      <Text style={styles.place} numberOfLines={1}>{from}</Text>
      <Icon name="arrowRight24" />
      <Text style={styles.place} numberOfLines={1}>{to}</Text>
    </View>
  );
}

export function CompanyRow({ name, imageUrl, children }: { name: string; imageUrl?: string | null; children?: ReactNode }) {
  return (
    <View style={styles.company}>
      {imageUrl ? <Image source={{ uri: imageUrl }} style={styles.logo} contentFit="cover" /> : <Avatar name={name} size={64} radius={12} />}
      <View style={styles.companyText}>
        <Text style={font(17, 24, 'Medium')} numberOfLines={1}>{name}</Text>
        {children}
      </View>
    </View>
  );
}

export function GrayButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} onPress={onPress} disabled={disabled}
      style={({ pressed }) => [styles.gray, (pressed || disabled) && styles.dim]}>
      <Text style={font(17, 24, 'Medium')}>{label}</Text>
    </Pressable>
  );
}

export function TextButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} onPress={onPress} disabled={disabled}
      style={({ pressed }) => [styles.textButton, (pressed || disabled) && styles.dim]}>
      <Text style={font(17, 24, 'Medium', '#666')}>{label}</Text>
    </Pressable>
  );
}

export function Notice({ children }: { children: string }) {
  return <Text style={styles.notice}>{children}</Text>;
}

/** onExpired는 사진이 열리지 않을 때 새 주소를 받아 온다. */
export function PhotoStrip({ urls, onExpired }: { urls: string[]; onExpired: () => unknown }) {
  const retry = useRetry(onExpired);
  const [current, setCurrent] = useState<number | null>(null);
  if (!urls.length) return null;
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.photos}>
        {urls.map((uri, i) => (
          <Pressable key={i} accessibilityRole="button" accessibilityLabel={`사진 ${i + 1} 크게 보기`} onPress={() => setCurrent(i)}>
            <RemotePhoto uri={uri} onFail={retry} style={styles.photo} contentFit="cover" enforceEarlyResizing />
          </Pressable>
        ))}
      </ScrollView>
      {current != null && (
        <ImageViewerModal
          visible initialIndex={current} count={urls.length} onClose={() => setCurrent(null)}
          renderImage={(i, width, height) => <RemotePhoto uri={urls[i]} onFail={retry} accessible accessibilityLabel={`사진 ${i + 1}`} style={{ width, height }} contentFit="contain" />}
        />
      )}
    </>
  );
}

export interface Belonging {
  name: string;
  quantity: number;
}

const PREVIEW_COUNT = 4;

export function BelongingsCard({ vehicles, items }: { vehicles: string; items: Belonging[] }) {
  const [expanded, setExpanded] = useState(false);
  const total = items.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <View style={styles.belongings}>
      <View style={styles.block}>
        <Text style={font(20, 28, 'Medium')}>이삿짐 정보</Text>
        <View style={{ gap: 4 }}>
          <Text style={font(15, 20, 'Regular', '#444')}>예상 운반 차량</Text>
          <Text style={font(18, 26, 'Medium')}>{vehicles}</Text>
          <Text style={font(13, 18, 'Regular', '#666')}>실제 필요한 차량은 이사업체에서 확인 후 결정해요</Text>
        </View>
      </View>
      <View style={[styles.line, { marginHorizontal: 16 }]} />
      <View style={styles.block}>
        <View style={styles.row}>
          <Text style={font(18, 26, 'Medium')}>이삿짐 정보</Text>
          <Text style={font(16, 24, 'Regular', '#666')}>{items.length}종 · {total}개</Text>
        </View>
        {(expanded ? items : items.slice(0, PREVIEW_COUNT)).map(({ name, quantity }) => (
          <View key={name} style={styles.row}>
            <Text style={font(15, 22, 'Regular', '#444')}>{name}</Text>
            <Text style={font(15, 22)}>{quantity}개</Text>
          </View>
        ))}
      </View>
      {items.length > PREVIEW_COUNT && (
        <>
          <View style={styles.line} />
          <Pressable accessibilityRole="button" accessibilityState={{ expanded }} style={[styles.row, { padding: 16 }]}
            onPress={() => setExpanded(value => !value)}>
            <Text style={font(15, 20, 'Medium', '#666')}>{expanded ? '이삿짐 접기' : '이삿짐 전체 보기'}</Text>
            <Icon name={expanded ? 'chevronUp20' : 'chevronRight20'} />
          </Pressable>
        </>
      )}
    </View>
  );
}

const available = (value: boolean | null | undefined, yes: string, no: string) => value == null ? '확인 필요' : value ? yes : no;

export function LocationRow({ location, departure }: { location: LocationInfo; departure?: boolean }) {
  const { address, detailAddress, elevator, parking, ladderTruck } = location;
  const features = [
    ['엘리베이터', available(elevator, '있음', '없음')],
    ['트럭 주차', available(parking, '가능', '불가능')],
    ['사다리차', ladderTruck === 'REQUIRED' ? '필요' : ladderTruck === 'NOT_REQUIRED' ? '불필요' : '확인 필요'],
  ];
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <View style={{ width: 18 }}>
        <Image
          style={{ width: 12, height: 18 }} contentFit="contain"
          source={departure ? require('../../../assets/figma/a011f19e42cdad7b.svg') : require('../../../assets/figma/0f165da3864f3b6c.svg')}
        />
        {departure && <Image source={require('../../../assets/figma/acfdd23ed0c619fc.svg')} style={styles.connector} contentFit="fill" />}
      </View>
      <View style={[{ flex: 1, gap: 12 }, departure && { paddingBottom: 20 }]}>
        <View style={{ gap: 4 }}>
          <Text style={font(13, 18, 'Regular', '#666')}>{departure ? '출발지' : '도착지'}</Text>
          <Text style={font(18, 26, 'Medium')}>{address}</Text>
          {!!detailAddress && <Text style={font(15, 22, 'Regular', '#666')}>{detailAddress}</Text>}
        </View>
        <View style={[styles.row, { gap: 8 }]}>
          {features.map(([label, value]) => (
            <View key={label} style={{ flex: 1, gap: 2 }}>
              <Text style={font(13, 18, 'Regular', '#666')}>{label}</Text>
              <Text style={font(15, 20, 'Medium')}>{value}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F6F6F6' },
  container: { flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center' },
  content: { flexGrow: 1, paddingHorizontal: 16, paddingBottom: 24, gap: 16 },
  footer: { paddingTop: 8, paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
  card: { backgroundColor: '#FFF', borderRadius: 20, padding: 16, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  value: { ...font(15, 22, 'Medium'), flex: 1, textAlign: 'right' },
  badge: { ...font(13, 18, 'SemiBold'), paddingVertical: 4, paddingHorizontal: 8, borderRadius: 8, overflow: 'hidden' },
  route: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  place: { ...font(20, 28, 'SemiBold'), flexShrink: 1 },
  company: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 64, height: 64, borderRadius: 12, borderWidth: 0.5, borderColor: '#00000008' },
  companyText: { flex: 1, gap: 4 },
  gray: { minHeight: 48, borderRadius: 99, backgroundColor: '#0000000D', alignItems: 'center', justifyContent: 'center' },
  textButton: { minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.5 },
  notice: { ...font(15, 22, 'Medium', '#666'), backgroundColor: '#EEE', borderRadius: 16, overflow: 'hidden', padding: 12 },
  strip: { flexGrow: 0, marginHorizontal: -16 },
  photos: { gap: 8, paddingHorizontal: 16 },
  photo: { width: 76, height: 76, borderRadius: 12 },
  belongings: { backgroundColor: '#FFF', borderRadius: 20 },
  block: { padding: 16, gap: 16 },
  line: { height: 1, backgroundColor: '#0000000D' },
  connector: { width: 12, flex: 1, marginVertical: -4 },
});
