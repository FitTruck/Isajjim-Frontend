import { useRef } from 'react';
import { PanResponder } from 'react-native';
import { invalidate } from '@react-three/fiber';
import { releaseTouches } from './touchHandover';

export function usePinchZoom(orbitControlsRef: React.RefObject<any>) {
  const zoomDeltaRef = useRef<number>(0);
  const lastPinchDistRef = useRef<number | null>(null);

  const pinchResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: (_, gs) => gs.numberActiveTouches === 2,
      onMoveShouldSetPanResponder: (_, gs) => gs.numberActiveTouches === 2,
      onPanResponderGrant: (e) => {
        lastPinchDistRef.current = null;
        const canvas = orbitControlsRef.current?.domElement;
        if (canvas) releaseTouches(canvas, e.nativeEvent.touches);
      },
      onPanResponderMove: (e) => {
        const touches = e.nativeEvent.touches;
        if (touches.length !== 2) return;
        const dx = touches[0].pageX - touches[1].pageX;
        const dy = touches[0].pageY - touches[1].pageY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (lastPinchDistRef.current != null) {
          zoomDeltaRef.current += (dist - lastPinchDistRef.current) / 200;
          invalidate();
        }
        lastPinchDistRef.current = dist;
      },
      onPanResponderRelease: () => { lastPinchDistRef.current = null; },
      onPanResponderTerminate: () => { lastPinchDistRef.current = null; },
    })
  ).current;

  return { zoomDeltaRef, pinchResponder };
}
