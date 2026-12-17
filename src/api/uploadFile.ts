// fetch resolves even when storage rejects the file, so the status must be checked here.
export async function uploadFile(
  presignedUrl: string,
  localUri: string,
  mimeType = 'image/jpeg',
  signal?: AbortSignal,
): Promise<void> {
  const body = await (await fetch(localUri, { signal })).blob();
  const response = await fetch(presignedUrl, {
    method: 'PUT', body, signal, headers: { 'Content-Type': mimeType },
  });
  if (!response.ok) throw new Error(`Upload failed: ${response.status}`);
}
