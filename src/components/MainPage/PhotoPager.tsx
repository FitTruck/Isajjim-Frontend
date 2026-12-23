import React, { useState, useRef } from 'react';
import { ScrollView, StyleSheet, View, Pressable, useWindowDimensions } from 'react-native';

// Full-width photos use several MB each, so only the ones about to be seen stay in memory.
const NEARBY = 2;

interface Props {
  count: number;
  onChange?: (index: number) => void;
  fullHeight?: boolean;
  renderPhoto: (index: number, width: number) => React.ReactNode;
}

export default function PhotoPager({ count, onChange, fullHeight = false, renderPhoto }: Props) {
  const { width } = useWindowDimensions();
  const [frame, setFrame] = useState(Math.min(width, 560));
  const [active, setActive] = useState(0);
  const [target, setTarget] = useState(-1); // photo jumped to with a dot
  const scroll = useRef<ScrollView>(null);
  const photoWidth = Math.max(frame - 32, 1);
  const stride = photoWidth + 8;
  if (!count) return null;

  return (
    <View style={fullHeight && styles.full} onLayout={e => setFrame(e.nativeEvent.layout.width)}>
      <ScrollView
        horizontal
        ref={scroll}
        snapToInterval={stride}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.track}
        onContentSizeChange={() => scroll.current?.scrollTo({ x: active * stride, animated: false })}
        onScroll={e => {
          const index = Math.max(0, Math.min(count - 1, Math.round(e.nativeEvent.contentOffset.x / stride)));
          if (index !== active) {
            setActive(index);
            onChange?.(index);
          }
        }}
        scrollEventThrottle={32}
      >
        {Array.from({ length: count }, (_, i) => (
          <View key={i} style={[styles.photo, { width: photoWidth }, !fullHeight && { height: photoWidth * 4 / 3 }]}>
            {(Math.abs(i - active) <= NEARBY || i === target) && renderPhoto(i, photoWidth)}
          </View>
        ))}
      </ScrollView>
      <View style={styles.dots}>
        {Array.from({ length: count }, (_, i) => (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityState={{ selected: active === i }}
            accessibilityLabel={`사진 ${i + 1}`}
            hitSlop={3}
            onPress={() => {
              setTarget(i);
              scroll.current?.scrollTo({ x: stride * i });
            }}
            style={[styles.dot, active === i && styles.active]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  full: { flex: 1 },
  track: { paddingHorizontal: 16, gap: 8 },
  photo: { overflow: 'hidden', borderRadius: 24, backgroundColor: '#f6f6f6' },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center', flexWrap: 'wrap', paddingVertical: 8, paddingHorizontal: 16 },
  dot: { height: 8, width: 8, borderRadius: 4, backgroundColor: '#ccc' },
  active: { backgroundColor: '#000', width: 20 },
});
