import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfiguredProvider } from './configured.provider.js';
import { ProviderUnavailableError } from './provider.interface.js';

const context = { signal: new AbortController().signal, requestId: 'test-request' };

afterEach(() => vi.unstubAllGlobals());

describe('authorized provider gateway', () => {
  it('fails closed when server credentials are missing', async () => {
    const provider = new ConfiguredProvider('youtube', '', '');
    await expect(provider.getMetadata(new URL('https://www.youtube.com/watch?v=example'), context)).rejects.toBeInstanceOf(ProviderUnavailableError);
  });

  it('uses the configured gateway and accepts only the documented metadata contract', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: {
        title: 'Owned test video',
        mediaType: 'video',
        formats: [{ id: 'source-mp4', label: 'Source MP4', container: 'mp4', quality: '1080p' }],
      },
    }), { status: 200, headers: { 'content-type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const provider = new ConfiguredProvider('youtube', 'https://licensed-provider.example/v1/', 'server-secret');

    const metadata = await provider.getMetadata(new URL('https://www.youtube.com/watch?v=example'), context);

    expect(metadata.platform).toBe('youtube');
    expect(metadata.formats).toEqual([{ id: 'source-mp4', label: 'Source MP4', container: 'mp4', quality: '1080p' }]);
    expect(fetchMock).toHaveBeenCalledWith(new URL('https://licensed-provider.example/v1/metadata'), expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({ authorization: 'Bearer server-secret' }),
    }));
  });
});
