import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

// The Expo camera web implementation loads an unrelated QR script from a CDN.
// Use the browser's own camera and never send the preview off-device.
export type CameraType = 'front' | 'back';
export type PermissionResponse = { granted: boolean; canAskAgain: boolean };

export const Camera = {
  async getCameraPermissionsAsync() {
    const permission = await navigator.permissions?.query({ name: 'camera' }).catch(() => null);
    return { granted: permission?.state === 'granted', canAskAgain: true };
  },
};

interface ViewProps {
  facing: CameraType;
  onCameraReady: () => void;
  onMountError: () => void;
}

interface CaptureHandle {
  takePictureAsync: () => Promise<{ uri: string; width: number; height: number }>;
}

export const CameraView = forwardRef<CaptureHandle, ViewProps>(function CameraView(
  { facing, onCameraReady, onMountError }, ref,
) {
  const video = useRef<HTMLVideoElement>(null);
  const error = useRef(onMountError);
  error.current = onMountError;
  useEffect(() => {
    let active = true;
    let media: MediaStream | undefined;
    const stop = () => media?.getTracks().forEach(track => track.stop());
    async function start() {
      try {
        media = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing === 'back' ? 'environment' : 'user', width: { ideal: 1920 } },
          audio: false,
        });
        if (!active || !video.current) return stop();
        video.current.srcObject = media;
        await video.current.play();
      } catch {
        if (active) error.current();
      }
    }
    void start();
    return () => {
      active = false;
      stop();
    };
  }, [facing]);

  useImperativeHandle(ref, () => ({
    async takePictureAsync() {
      const frame = video.current;
      if (!frame?.videoWidth) throw new Error('Camera not ready');
      const canvas = document.createElement('canvas');
      canvas.width = frame.videoWidth;
      canvas.height = frame.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Missing camera canvas');
      ctx.drawImage(frame, 0, 0);
      return { uri: canvas.toDataURL('image/jpeg', 1), width: canvas.width, height: canvas.height };
    },
  }));
  return (
    <video
      ref={video} playsInline muted autoPlay onPlaying={onCameraReady}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
    />
  );
});
