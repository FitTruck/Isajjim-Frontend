import { useLayoutEffect, useRef, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { getChatPresignedUrls } from '../api/chatApi';
import { uploadFile } from '../../../shared/api/uploadFile';
import { preparePhoto, uploadExtension } from '../../estimate/lib/shrinkPhoto';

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
        quality: 1,
        allowsMultipleSelection: true,
        selectionLimit: MAX_PHOTOS,
      });
      if (result.canceled || signal.aborted) return;
      const stamp = Date.now();
      const fileNames: string[] = [];
      const photos: Awaited<ReturnType<typeof preparePhoto>>[] = [];
      for (const [i, { uri, fileName, mimeType, width, height }] of result.assets.slice(0, MAX_PHOTOS).entries()) {
        const photo = { fileName: fileName ?? 'photo.jpg', mimeType: mimeType ?? 'image/jpeg', localUri: uri, width, height };
        fileNames.push(`chat-${stamp}-${i}${uploadExtension(photo)}`);
        photos.push(await preparePhoto(photo));
        if (signal.aborted) return;
      }
      const urls = await getChatPresignedUrls(fileNames);
      if (signal.aborted) return;
      await Promise.all(photos.map((photo, i) => uploadFile(urls[i].presignedUrl, photo.localUri, photo.mimeType, signal)));
      if (!signal.aborted) photos.forEach((_, i) => onUploaded(urls[i].fileUrl));
    } catch {
      if (!signal.aborted) onFail();
    } finally {
      if (!signal.aborted) setSending(false);
    }
  };

  return { isSending, sendPhotos };
}
