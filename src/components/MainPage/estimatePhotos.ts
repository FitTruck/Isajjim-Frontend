import { Platform } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';
import { fetchEventSource } from '@microsoft/fetch-event-source';
import EventSource from 'react-native-sse';
import api from '../../api/axiosInstance';
import { EstimateData } from '../../api/estimateApi';
import { getAccessToken } from '../../auth/tokenStorage';
import { UploadedImage } from '../../types/common';
import { BACKEND_DOMAIN } from '../../utils/Server';

interface SignedUpload {
  presignedUrl: string;
  fileUrl: string;
}

export async function submitPhotos(
  photos: UploadedImage[],
  signal: AbortSignal,
  onProgress: (sent: number) => void,
) {
  const stamp = Date.now();
  const fileNames = photos.map((image, i) => {
    const extension = Platform.OS === 'web' ? image.fileName.match(/\.\w+$/)?.[0] : null;
    return `room-${stamp}-${i}${extension ?? '.jpg'}`;
  });
  const signed = await api.post<{ data: { urls: SignedUpload[] } }>(
    '/api/v1/presigned-url', { fileNames, folder: 'ROOM' }, { signal },
  );
  const urls = signed.data.data.urls;
  if (urls.length !== photos.length) throw new Error('Missing signed URL');

  // Avoid decoding every full-resolution photo in memory at once.
  const images = new Array<UploadedImage>(photos.length);
  let current = 0;
  let sent = 0;
  async function upload() {
    while (current < photos.length && !signal.aborted) {
      const index = current++;
      const original = photos[index];
      // Use the orientation and dimensions actually seen by the analysis server.
      const normalized = Platform.OS === 'web' ? null : await ImageManipulator.manipulateAsync(
        original.localUri, [], { compress: 1, format: ImageManipulator.SaveFormat.JPEG },
      );
      const localUri = normalized?.uri ?? original.localUri;
      const mimeType = normalized ? 'image/jpeg' : original.mimeType;
      const blob = await (await fetch(localUri, { signal })).blob();
      const response = await fetch(urls[index].presignedUrl, {
        method: 'PUT', headers: { 'Content-Type': mimeType }, body: blob, signal,
      });
      if (!response.ok) throw new Error('Upload failed');
      images[index] = {
        localUri, mimeType, fileName: fileNames[index], firebaseUri: urls[index].fileUrl,
        width: normalized?.width ?? original.width, height: normalized?.height ?? original.height,
      };
      if (!signal.aborted) onProgress(++sent);
    }
  }
  await Promise.all([upload(), upload()]);
  const created = await api.post<{ data: { estimateId: number } }>(
    '/api/v1/estimates', { imageUrls: images.map(img => img.firebaseUri) }, { signal },
  );
  const estimateId = created.data.data.estimateId;
  if (!estimateId) throw new Error('Missing estimate id');
  return { estimateId, images };
}

export function watchAnalysis(
  estimateId: number,
  onComplete: (analysis: { data: EstimateData }) => void,
  onError: () => void,
) {
  const url = `${BACKEND_DOMAIN}/api/v1/estimates/${estimateId}/sse`;
  const token = getAccessToken();
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  const controller = new AbortController();
  let stream: EventSource<'sse'> | undefined;
  let closed = false;
  const timer = setTimeout(() => finish(false), 180_000);

  function stop() {
    closed = true;
    clearTimeout(timer);
    controller.abort();
    stream?.removeAllEventListeners();
    stream?.close();
  }

  // The backend also emits COMPLETED on reconnect for finished estimates.
  async function finish(completed: boolean) {
    if (closed) return;
    stop();
    try {
      const response = await api.get<{ data: EstimateData }>(`/api/v1/estimates/${estimateId}`);
      const analysis = response.data;
      if (Array.isArray(analysis.data?.images) && (completed || analysis.data.aiStatus === 'COMPLETED')) {
        onComplete(analysis);
      } else onError();
    } catch {
      onError();
    }
  }

  if (Platform.OS === 'web') {
    fetchEventSource(url, {
      headers,
      signal: controller.signal,
      openWhenHidden: true,
      onmessage: event => {
        if (event.event === 'sse' && event.data === 'COMPLETED') void finish(true);
      },
      onclose: () => { void finish(false); },
      onerror: error => { throw error; },
    }).catch(() => finish(false));
  } else {
    stream = new EventSource<'sse'>(url, { headers, pollingInterval: 0 });
    stream.addEventListener('sse', event => {
      if (event.data === 'COMPLETED') void finish(true);
    });
    stream.addEventListener('error', () => { void finish(false); });
    stream.addEventListener('close', () => { void finish(false); });
  }
  return stop;
}
