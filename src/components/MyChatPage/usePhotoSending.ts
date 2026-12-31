import { useLayoutEffect, useRef, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { getChatPresignedUrls } from '../../api/chatApi';
import { uploadFile } from '../../api/uploadFile';

const MAX_PHOTOS = 4;

interface Options {
  /** 화면을 떠나면 false. 올리던 사진을 멈추고 보내지 않는다. */
  active: boolean;
  onUploaded: (url: string) => void;
  onFail: () => void;
}

/** 앨범에서 고른 사진을 모두 올린 뒤 한 장씩 알린다. */
export function usePhotoSending({ active, onUploaded, onFail }: Options) {
  const [isSending, setSending] = useState(false);
  const upload = useRef<AbortController | null>(null);

  useLayoutEffect(() => {
    if (!active) setSending(false);
    return () => {
      upload.current?.abort();
    };
  }, [active]);

  const sendPhotos = async () => {
    if (isSending) return;
    const controller = new AbortController();
    upload.current = controller;
    const { signal } = controller;
    try {
      setSending(true);
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
        allowsMultipleSelection: true,
        selectionLimit: MAX_PHOTOS,
      });
      if (result.canceled || signal.aborted) return;
      const assets = result.assets.slice(0, MAX_PHOTOS);
      const urls = await getChatPresignedUrls(
        assets.map((asset, i) => asset.fileName?.slice(-100) ?? `chat_${Date.now()}_${i}.jpg`),
      );
      if (signal.aborted) return;
      await Promise.all(assets.map((asset, i) => uploadFile(urls[i].presignedUrl, asset.uri, asset.mimeType, signal)));
      if (!signal.aborted) assets.forEach((_, i) => onUploaded(urls[i].fileUrl));
    } catch {
      if (!signal.aborted) onFail();
    } finally {
      if (!signal.aborted) setSending(false);
    }
  };

  return { isSending, sendPhotos };
}
