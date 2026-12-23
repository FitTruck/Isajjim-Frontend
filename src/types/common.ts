export interface UploadedImage {
  fileName: string;
  mimeType: string;
  firebaseUri?: string;
  localUri: string;
  width: number;
  height: number;
}
