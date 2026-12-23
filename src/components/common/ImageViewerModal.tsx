import React, { useCallback, useRef, useState } from 'react';
import {
  Modal, View, Text, TouchableOpacity, FlatList, Platform,
  useWindowDimensions, StyleSheet,
  type NativeScrollEvent, type NativeSyntheticEvent,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue, useAnimatedStyle, withSpring, runOnJS,
} from 'react-native-reanimated';
import { X } from 'lucide-react-native';

interface ZoomablePageProps {
  width: number;
  height: number;
  zoomed: boolean;
  children: React.ReactNode;
  onSwipeDown: () => void;
  onZoomChange: (zoomed: boolean) => void;
}

function ZoomablePage({ width, height, zoomed, children, onSwipeDown, onZoomChange }: ZoomablePageProps) {
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);

  const resetZoom = () => {
    'worklet';
    scale.value = withSpring(1);
    savedScale.value = 1;
    translateX.value = withSpring(0);
    translateY.value = withSpring(0);
    savedTranslateX.value = 0;
    savedTranslateY.value = 0;
  };

  const pinch = Gesture.Pinch()
    .onUpdate(e => {
      scale.value = Math.max(1, Math.min(savedScale.value * e.scale, 5));
    })
    .onEnd(() => {
      if (scale.value <= 1) {
        resetZoom();
        runOnJS(onZoomChange)(false);
      } else {
        savedScale.value = scale.value;
        runOnJS(onZoomChange)(true);
      }
    });

  const createPan = () => Gesture.Pan()
    .onUpdate(e => {
      if (scale.value <= 1) {
        if (e.translationY > 0) translateY.value = e.translationY;
      } else {
        const maxX = (width * (scale.value - 1)) / 2;
        const maxY = (height * (scale.value - 1)) / 2;
        translateX.value = Math.max(-maxX, Math.min(savedTranslateX.value + e.translationX, maxX));
        translateY.value = Math.max(-maxY, Math.min(savedTranslateY.value + e.translationY, maxY));
      }
    })
    .onEnd(e => {
      if (scale.value <= 1) {
        if (e.translationY > 120) {
          runOnJS(onSwipeDown)();
        } else {
          translateY.value = withSpring(0);
        }
      } else {
        savedTranslateX.value = translateX.value;
        savedTranslateY.value = translateY.value;
      }
    });

  // 확대하지 않았을 때 한 손가락 가로 끌기는 받지 않고 FlatList에 넘겨 사진을 넘기게 한다.
  const dragDown = createPan().activeOffsetY(10).failOffsetX([-10, 10]);
  const dragAnywhere = createPan().minPointers(zoomed ? 1 : 2);

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      resetZoom();
      runOnJS(onZoomChange)(false);
    });

  const composed = Gesture.Simultaneous(pinch, Gesture.Race(doubleTap, dragDown, dragAnywhere));

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  // 웹 기본값 none은 가로 스크롤까지 막아 사진을 넘길 수 없다.
  // touchAction은 처음 붙을 때만 적용되므로 zoomed로 바꾸지 않는다. 확대 중에는 scrollEnabled가 꺼진 목록이 스크롤을 막는다.
  return (
    <GestureDetector gesture={composed} touchAction="pan-x">
      <Animated.View style={[{ width, height, justifyContent: 'center', alignItems: 'center' }, animatedStyle]}>
        {children}
      </Animated.View>
    </GestureDetector>
  );
}

export interface ImageViewerModalProps {
  visible: boolean;
  onClose: () => void;
  count: number;
  initialIndex?: number;
  renderImage: (index: number, width: number, height: number) => React.ReactNode;
  bottomActions?: React.ReactNode;
}

export default function ImageViewerModal({
  visible, onClose, count, initialIndex = 0, renderImage, bottomActions,
}: ImageViewerModalProps) {
  const { width, height } = useWindowDimensions();
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const listRef = useRef<FlatList>(null);

  const handleZoomChange = useCallback((zoomed: boolean) => {
    setScrollEnabled(!zoomed);
  }, []);

  const updateIndex = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setCurrentIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  const data = Array.from({ length: count }, (_, i) => i);

  return (
    <Modal visible={visible} animationType="fade" transparent statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.closeBtn} onPress={onClose} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <X size={24} color="#fff" />
        </TouchableOpacity>

        {count > 1 && (
          <Text style={styles.counter}>{currentIndex + 1} / {count}</Text>
        )}

        <FlatList
          ref={listRef}
          data={data}
          horizontal
          pagingEnabled
          scrollEnabled={scrollEnabled}
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={initialIndex}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          windowSize={3} // the current photo and one on each side
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          onMomentumScrollEnd={updateIndex}
          // react-native-web은 onMomentumScrollEnd를 부르지 않는다.
          onScroll={Platform.OS === 'web' ? updateIndex : undefined}
          keyExtractor={i => String(i)}
          renderItem={({ item: i }) => (
            <ZoomablePage
              width={width}
              height={height}
              zoomed={!scrollEnabled}
              onSwipeDown={onClose}
              onZoomChange={handleZoomChange}
            >
              {renderImage(i, width, height)}
            </ZoomablePage>
          )}
        />

        {bottomActions && (
          <View style={styles.bottomActions}>
            {bottomActions}
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
  },
  closeBtn: {
    position: 'absolute',
    top: 52,
    right: 20,
    zIndex: 10,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  counter: {
    position: 'absolute',
    top: 56,
    zIndex: 10,
    width: '100%',
    textAlign: 'center',
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  bottomActions: {
    position: 'absolute',
    bottom: 48,
    width: '100%',
    alignItems: 'center',
    zIndex: 10,
  },
});
