import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, fetchEspn } from '../../src/lib/api';

const fetchMock = vi.fn();

function jsonResponse(body, { ok = true, status = 200 } = {}) {
  return { ok, status, json: async () => body };
}

describe('fetchEspn', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('requests the same-origin proxy and returns JSON', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ events: [] }));
    const signal = new AbortController().signal;

    await expect(fetchEspn('schedule', { signal })).resolves.toEqual({ events: [] });
    expect(fetchMock).toHaveBeenCalledWith('/api/espn?resource=schedule', {
      headers: { Accept: 'application/json' },
      signal,
    });
  });

  it('URL-encodes the resource key', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}));
    await fetchEspn('team stats');
    expect(fetchMock.mock.calls[0][0]).toBe('/api/espn?resource=team%20stats');
  });

  it('throws a friendly ApiError for a 502 response', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: 'upstream failed' }, { ok: false, status: 502 }));

    const error = await fetchEspn('roster').catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(502);
    expect(error.message).toMatch(/isn't responding right now/i);
  });

  it('wraps network errors as ApiError without hiding aborts', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(fetchEspn('roster')).rejects.toMatchObject({
      name: 'ApiError',
      status: 0,
    });

    const abort = new DOMException('Aborted', 'AbortError');
    fetchMock.mockRejectedValueOnce(abort);
    await expect(fetchEspn('roster')).rejects.toBe(abort);
  });

  it('wraps invalid JSON in ApiError', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('Unexpected token');
      },
    });

    await expect(fetchEspn('news')).rejects.toMatchObject({
      name: 'ApiError',
      status: 200,
    });
  });
});
