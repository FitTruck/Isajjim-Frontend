import { Platform } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';
import { fetchEventSource } from '@microsoft/fetch-event-source';
import EventSource from 'react-native-sse';
import api from '../../api/axiosInstance';
import { uploadFile } from '../../api/uploadFile';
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
      await uploadFile(urls[index].presignedUrl, localUri, mimeType, signal);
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

export type AnalysisProblem = 'connection' | 'failed' | 'incomplete';

export function watchAnalysis(
  estimateId: number,
  onComplete: (analysis: { data: EstimateData }) => void,
  onError: (reason: AnalysisProblem) => void,
  expectedPhotos: number,
  onProgress?: (completed: number) => void,
) {
  const url = `${BACKEND_DOMAIN}/api/v1/estimates/${estimateId}/sse`;
  const token = getAccessToken();
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  const controller = new AbortController();
  const query = new AbortController();
  let stream: EventSource<'sse' | 'progress'> | undefined;
  let timer = setTimeout(checkStatus, 180_000);
  let lastCompleted = -1;

  // Older servers only send terminal events. A progress event never finalizes the estimate.
  function reportProgress(update: unknown) {
    if (!onProgress || query.signal.aborted || !update || typeof update !== 'object'
      || !('total' in update) || !('completed' in update)) return;
    const { completed, total } = update;
    if (total !== expectedPhotos || typeof completed !== 'number' || !Number.isInteger(completed)
      || completed <= lastCompleted || completed > expectedPhotos) return;
    lastCompleted = completed;
    if (!controller.signal.aborted) {
      clearTimeout(timer);
      timer = setTimeout(checkStatus, 180_000);
    }
    onProgress(completed);
  }

  function streamProgress(data: string | null) {
    if (!data || controller.signal.aborted) return;
    let update: unknown;
    try { update = JSON.parse(data); } catch { return; }
    reportProgress(update);
  }

  function disconnect() {
    controller.abort();
    stream?.removeAllEventListeners();
    stream?.close();
    stream = undefined;
  }

  function stop() {
    query.abort();
    clearTimeout(timer);
    disconnect();
  }

  // An event or disconnect only tells us to check the existing estimate. Do
  // not treat an elapsed client timer as a failed job or submit a second one.
  function checkStatus() {
    if (controller.signal.aborted) return;
    clearTimeout(timer);
    disconnect();
    void poll();
  }

  async function poll() {
    let analysis: { data: EstimateData };
    try {
      const response = await api.get<{ data: EstimateData }>(`/api/v1/estimates/${estimateId}`, { signal: query.signal });
      analysis = response.data;
    } catch {
      if (!query.signal.aborted) onError('connection');
      return;
    }
    if (query.signal.aborted) return;
    const result = analysis?.data;
    if (result?.estimateId !== estimateId) return onError('incomplete');
    if (result.aiStatus === 'PENDING' || result.aiStatus === 'PROCESSING') {
      reportProgress(result.progress);
      timer = setTimeout(poll, 10_000);
      return;
    }
    if (result.aiStatus === 'FAILED') return onError('failed');
    const images = result.images;
    if (result.aiStatus !== 'COMPLETED' || !Array.isArray(images) || !images.length
      || images.length !== expectedPhotos || images.some(img => !img?.imageId || !Array.isArray(img.furnitureList))
      || new Set(images.map(img => img.imageId)).size !== expectedPhotos) return onError('incomplete');
    onComplete(analysis);
  }

  if (Platform.OS === 'web') {
    fetchEventSource(url, {
      headers,
      signal: controller.signal,
      openWhenHidden: true,
      onmessage: event => {
        if (event.event === 'progress') streamProgress(event.data);
        if (event.event === 'sse' && (event.data === 'COMPLETED' || event.data === 'FAILED')) checkStatus();
      },
      onclose: checkStatus,
      onerror: error => { throw error; },
    }).catch(checkStatus);
  } else {
    stream = new EventSource<'sse' | 'progress'>(url, { headers, pollingInterval: 0 });
    stream.addEventListener('progress', event => streamProgress(event.data));
    stream.addEventListener('sse', event => {
      if (event.data === 'COMPLETED' || event.data === 'FAILED') checkStatus();
    });
    stream.addEventListener('error', checkStatus);
    stream.addEventListener('close', checkStatus);
  }
  return stop;
}
