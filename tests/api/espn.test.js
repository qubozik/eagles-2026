// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import handler from '../../api/espn.js';

const fetchMock = vi.fn();

function createRequest({ resource, method = 'GET', url } = {}) {
  const hasResource = resource !== undefined;
  return {
    method,
    query: hasResource ? { resource } : {},
    url:
      url ??
      `/api/espn${hasResource ? `?resource=${encodeURIComponent(resource)}` : ''}`,
  };
}

function createResponse() {
  const res = {
    statusCode: 200,
    headers: {},
    body: undefined,
  };

  res.setHeader = vi.fn((name, value) => {
    res.headers[name.toLowerCase()] = value;
  });
  res.status = vi.fn((code) => {
    res.statusCode = code;
    return res;
  });
  res.json = vi.fn((body) => {
    res.body = body;
    return res;
  });

  return res;
}

function jsonResponse(body) {
  return { ok: true, status: 200, json: async () => body };
}

describe('api/espn proxy', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('rejects unknown resources with 400 and never calls ESPN', async () => {
    const res = createResponse();
    await handler(createRequest({ resource: 'https://evil.example/' }), res);

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: 'Unknown resource: https://evil.example/' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a missing resource with 400', async () => {
    const res = createResponse();
    await handler(createRequest(), res);

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: 'Unknown resource: ' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects non-GET methods', async () => {
    const res = createResponse();
    await handler(createRequest({ resource: 'schedule', method: 'POST' }), res);

    expect(res.statusCode).toBe(405);
    expect(res.headers.allow).toBe('GET');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('proxies an allowlisted resource with CDN cache headers', async () => {
    const payload = { events: [{ id: '401900001' }] };
    fetchMock.mockResolvedValueOnce(jsonResponse(payload));

    const res = createResponse();
    await handler(createRequest({ resource: 'schedule' }), res);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/21/schedule?season=2026',
    );
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual(payload);
    expect(res.headers['cache-control']).toBe(
      'public, s-maxage=300, stale-while-revalidate=900',
    );
  });

  it('reads the resource from the URL when req.query is unavailable', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ athletes: [] }));

    const res = createResponse();
    await handler({ method: 'GET', url: '/api/espn?resource=roster' }, res);

    expect(res.statusCode).toBe(200);
    expect(fetchMock.mock.calls[0][0]).toContain('/teams/21/roster');
  });

  it('returns 502 when every upstream attempt fails', async () => {
    fetchMock.mockRejectedValue(new Error('network down'));

    const res = createResponse();
    await handler(createRequest({ resource: 'roster' }), res);

    expect(res.statusCode).toBe(502);
    expect(res.body).toEqual({ error: 'Upstream ESPN request failed' });
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('tries the next injuries candidate and trims league-wide results to the Eagles', async () => {
    fetchMock
      .mockRejectedValueOnce(new Error('first candidate failed'))
      .mockResolvedValueOnce(
        jsonResponse({
          injuries: [
            { id: '21', abbreviation: 'PHI', injuries: [] },
            { id: '6', abbreviation: 'DAL', injuries: [] },
          ],
        }),
      );

    const res = createResponse();
    await handler(createRequest({ resource: 'injuries' }), res);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.statusCode).toBe(200);
    expect(res.body.injuries).toHaveLength(1);
    expect(res.body.injuries[0].abbreviation).toBe('PHI');
  });

  it('returns an empty injuries list instead of the league payload when the Eagles are absent', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        injuries: [
          { id: '6', abbreviation: 'DAL', injuries: [{ id: 'i1', status: 'Out' }] },
          { id: '19', abbreviation: 'NYG', injuries: [] },
        ],
      }),
    );

    const res = createResponse();
    await handler(createRequest({ resource: 'injuries' }), res);

    expect(res.statusCode).toBe(200);
    expect(res.body.injuries).toEqual([]);
  });

  it('enriches leader athlete references from the fixed core athlete URL', async () => {
    fetchMock.mockImplementation(async (url) => {
      if (url.endsWith('/teams/21/leaders')) {
        return jsonResponse({
          categories: [
            {
              name: 'passingLeader',
              displayName: 'Passing Leader',
              leaders: [
                {
                  rank: 1,
                  value: 3210,
                  displayValue: '3,210 YDS',
                  athlete: {
                    $ref: 'https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/athletes/4040715?lang=en',
                  },
                },
              ],
            },
          ],
        });
      }

      if (
        url ===
        'https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/athletes/4040715'
      ) {
        return jsonResponse({ id: '4040715', displayName: 'Jalen Hurts' });
      }

      throw new Error(`Unexpected URL: ${url}`);
    });

    const res = createResponse();
    await handler(createRequest({ resource: 'leaders' }), res);

    expect(res.statusCode).toBe(200);
    const leader = res.body.categories[0].leaders[0];
    expect(leader.athlete.displayName).toBe('Jalen Hurts');
    expect(leader.athlete.id).toBe('4040715');
  });

  it('caps athlete enrichment lookups at 12 references', async () => {
    const categories = Array.from({ length: 13 }, (_, index) => ({
      name: `category${index}`,
      displayName: `Category ${index}`,
      leaders: [
        {
          rank: 1,
          value: index,
          displayValue: String(index),
          athlete: {
            $ref: `https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/athletes/${1000 + index}?lang=en`,
          },
        },
      ],
    }));

    fetchMock.mockImplementation(async (url) => {
      if (url.endsWith('/teams/21/leaders')) return jsonResponse({ categories });
      if (url.includes('/athletes/')) {
        const id = url.split('/athletes/')[1];
        return jsonResponse({ id, displayName: `Player ${id}` });
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    const res = createResponse();
    await handler(createRequest({ resource: 'leaders' }), res);

    expect(res.statusCode).toBe(200);
    const athleteCalls = fetchMock.mock.calls
      .map(([url]) => url)
      .filter((url) => url.includes('/athletes/'));
    expect(athleteCalls).toHaveLength(12);
    expect(athleteCalls.some((url) => url.endsWith('/athletes/1012'))).toBe(false);
    expect(res.body.categories[0].leaders[0].athlete.displayName).toBe('Player 1000');
  });

  it('trims news results to 25 items', async () => {
    const results = Array.from({ length: 30 }, (_, index) => ({
      headline: `Item ${index}`,
      links: { web: { href: `https://www.espn.com/nfl/story/_/id/${index}` } },
    }));
    fetchMock.mockResolvedValueOnce(jsonResponse({ results }));

    const res = createResponse();
    await handler(createRequest({ resource: 'news' }), res);

    expect(res.statusCode).toBe(200);
    expect(res.body.results).toHaveLength(25);
    expect(res.body.results[24].headline).toBe('Item 24');
  });

  it('falls back to the second standings URL when the first fails', async () => {
    fetchMock
      .mockRejectedValueOnce(new Error('web standings failed'))
      .mockResolvedValueOnce(jsonResponse({ children: [] }));

    const res = createResponse();
    await handler(createRequest({ resource: 'standings' }), res);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://site.web.api.espn.com/apis/v2/sports/football/nfl/standings?season=2026&seasontype=2',
    );
    expect(fetchMock.mock.calls[1][0]).toBe(
      'https://site.api.espn.com/apis/v2/sports/football/nfl/standings?season=2026&seasontype=2',
    );
    expect(res.statusCode).toBe(200);
  });

  it('falls back to the site team leaders URL when the core endpoint fails', async () => {
    fetchMock
      .mockRejectedValueOnce(new Error('core leaders failed'))
      .mockResolvedValueOnce(jsonResponse({ categories: [] }));

    const res = createResponse();
    await handler(createRequest({ resource: 'leaders' }), res);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe(
      'https://site.web.api.espn.com/apis/site/v3/sports/football/nfl/teamleaders?team=21&season=2026&seasontype=2',
    );
    expect(res.statusCode).toBe(200);
  });
});
