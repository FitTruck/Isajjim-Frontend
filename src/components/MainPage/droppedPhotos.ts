import { UploadedImage } from '../../types/common';

function measure(uri: string) {
  return new Promise<{ width: number; height: number }>((resolve, reject) => {
    const image = new window.Image();
    image.onerror = () => reject(new Error('Unreadable image'));
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.src = uri;
  });
}

// Blob URLs, like the system picker uses, leave the files on disk instead of copying them into strings.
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
