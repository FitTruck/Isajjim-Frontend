import { Platform } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';
import { UploadedImage } from '../../types/common';

/** The AI server rejects photos over 25 megapixels, and sends Gemini at most 1,536px anyway. */
export const MAX_EDGE = 2048;
const QUALITY = 0.95;

type Size = Pick<UploadedImage, 'width' | 'height'>;
type Prepared = Pick<UploadedImage, 'localUri' | 'mimeType' | 'width' | 'height'>;

/** Null when the photo is small enough already, or when its size is unknown. */
export function shrunkSize({ width, height }: Size): Size | null {
  const scale = MAX_EDGE / Math.max(width, height);
  if (!(scale < 1)) return null;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Storage signs the file type taken from the name, so this must match what preparePhoto returns. */
export function uploadExtension(photo: UploadedImage): string {
  const original = photo.fileName.match(/\.\w+$/)?.[0];
  return Platform.OS === 'web' && !shrunkSize(photo) && original || '.jpg';
}

// Draw straight at the final size. iOS Safari returns a blank image from a full-size canvas.
async function shrinkOnWeb(uri: string, { width, height }: Size): Promise<Prepared> {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new window.Image();
    element.onerror = () => reject(new Error('Unreadable image'));
    element.onload = () => resolve(element);
    element.src = uri;
  });
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');
  context.fillStyle = '#fff'; // JPEG has no transparency
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, width, height);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
  if (!blob) throw new Error('Could not encode the photo');
  return { localUri: URL.createObjectURL(blob), mimeType: 'image/jpeg', width, height };
}

/** The returned size is the one the analysis server sees, so markers line up with it. */
export async function preparePhoto(photo: UploadedImage): Promise<Prepared> {
  const size = shrunkSize(photo);
  if (Platform.OS === 'web') {
    const { localUri, mimeType, width, height } = photo;
    return size ? shrinkOnWeb(localUri, size) : { localUri, mimeType, width, height };
  }
  // Give one side only, so the photo keeps its shape even if the picker reported it unrotated.
  const resize = photo.width >= photo.height ? { width: MAX_EDGE } : { height: MAX_EDGE };
  const { uri, width, height } = await ImageManipulator.manipulateAsync(
    photo.localUri, size ? [{ resize }] : [], { compress: QUALITY, format: ImageManipulator.SaveFormat.JPEG },
  );
  return { localUri: uri, mimeType: 'image/jpeg', width, height };
}
