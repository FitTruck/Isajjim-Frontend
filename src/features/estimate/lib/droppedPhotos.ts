import { UploadedImage } from '../../../domain/inventory/common';

function measure(uri: string) {
  return new Promise<{ width: number; height: number }>((resolve, reject) => {
    const image = new window.Image();
    image.onerror = () => reject(new Error('Unreadable image'));
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.src = uri;
  });
}

export async function readDroppedPhotos(files: File[]): Promise<UploadedImage[]> {
  const uris = files.map(file => URL.createObjectURL(file));
  try {
    const sizes = await Promise.all(uris.map(measure));
    return files.map((file, i) => ({ fileName: file.name, mimeType: file.type, localUri: uris[i], ...sizes[i] }));
  } catch (error) {
    uris.forEach(uri => URL.revokeObjectURL(uri));
    throw error;
  }
}
