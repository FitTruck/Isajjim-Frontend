import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { uploadFile } from '../uploadFile';

describe('uploadFile', () => {
  const original = globalThis.fetch;
  afterEach(() => { globalThis.fetch = original; });

  function respond(ok: boolean) {
    const fetchMock = jest.fn(async (_url: string, init?: RequestInit) =>
      init?.method === 'PUT' ? { ok, status: ok ? 200 : 403 } : { blob: async () => 'bytes' });
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    return fetchMock;
  }

  it('puts the local file at the signed URL', async () => {
    const fetchMock = respond(true);
    const { signal } = new AbortController();
    await uploadFile('https://signed', 'file:///photo.png', 'image/png', signal);
    expect(fetchMock).toHaveBeenLastCalledWith('https://signed', {
      method: 'PUT', body: 'bytes', headers: { 'Content-Type': 'image/png' }, signal,
    });
  });

  it('defaults to JPEG when the picker gives no type', async () => {
    const fetchMock = respond(true);
    await uploadFile('https://signed', 'file:///photo', undefined);
    expect(fetchMock.mock.calls[1][1]?.headers).toEqual({ 'Content-Type': 'image/jpeg' });
  });

  it('fails when storage rejects the file', async () => {
    respond(false);
    await expect(uploadFile('https://signed', 'file:///photo.png', 'image/png')).rejects.toThrow('403');
  });
});
