/**
 * Vercel serverless proxy for ESPN's public (unofficial) NFL endpoints.
 *
 * Security: the `resource` query parameter is an allowlist key, never a URL.
 * Only the fixed ESPN URLs in RESOURCES are fetched, so this cannot be used as
 * an open proxy. Successful responses get CDN cache headers to limit upstream
 * traffic; failures are not cached.
 */

const SITE = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl';
const SITE_V2 = 'https://site.api.espn.com/apis/v2/sports/football/nfl';
const WEB = 'https://site.web.api.espn.com/apis/v2/sports/football/nfl';
const CORE = 'https://sports.core.api.espn.com/v2/sports/football/leagues/nfl';
const SITE_TEAM_LEADERS =
  'https://site.web.api.espn.com/apis/site/v3/sports/football/nfl/teamleaders?team=21&season=2026&seasontype=2';

const EAGLES_TEAM_ID = '21';
const EAGLES_ABBREVIATION = 'PHI';
const UPSTREAM_TIMEOUT_MS = 8000;
const CACHE_CONTROL = 'public, s-maxage=300, stale-while-revalidate=900';
const MAX_ATHLETE_LOOKUPS = 12;
const MAX_NEWS_ITEMS = 25;

// Candidate URLs are tried in order; the first successful response wins.
// Every URL is hard-coded. Never build an upstream URL from user input.
const RESOURCES = {
  schedule: [`${SITE}/teams/21/schedule?season=2026`],
  standings: [
    `${WEB}/standings?season=2026&seasontype=2`,
    `${SITE_V2}/standings?season=2026&seasontype=2`,
  ],
  roster: [`${SITE}/teams/21/roster`],
  injuries: [
    `${SITE}/injuries?team=21`,
    `${SITE}/teams/21/injuries`,
    `${SITE}/injuries`,
  ],
  news: [`${SITE}/news?team=21&limit=25`],
  teamStats: [`${CORE}/seasons/2026/types/2/teams/21/statistics`],
  leaders: [
    `${CORE}/seasons/2026/types/2/teams/21/leaders`,
    SITE_TEAM_LEADERS,
  ],
};

function getResourceKey(req) {
  const raw = req?.query?.resource;
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value === 'string') return value;

  if (typeof req?.url === 'string') {
    try {
      return new URL(req.url, 'http://localhost').searchParams.get('resource') || '';
    } catch {
      return '';
    }
  }

  return '';
}

async function fetchJson(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Upstream responded with ${response.status}`);
    }

    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

function isEaglesGroup(group) {
  if (!group || typeof group !== 'object') return false;

  return (
    String(group.id ?? '') === EAGLES_TEAM_ID ||
    String(group.abbreviation ?? '').toUpperCase() === EAGLES_ABBREVIATION ||
    /philadelphia eagles/i.test(String(group.displayName ?? group.name ?? ''))
  );
}

function hasUsableInjuryPayload(data) {
  if (!data || typeof data !== 'object') return false;

  const list = Array.isArray(data.injuries)
    ? data.injuries
    : Array.isArray(data.items)
      ? data.items
      : null;

  if (!list) return false;
  if (list.length === 0) return true;
  if (list.some((entry) => entry && Array.isArray(entry.injuries))) return true;
  return list.some((entry) => entry && (entry.athlete || entry.status || entry.player));
}

// The league-wide site injuries feed is several megabytes. When upstream
// ignores the team filter, keep only the Eagles group before sending it on.
// If the Eagles have no entry, return a small empty list instead of the full feed.
function trimInjuries(data) {
  if (!data || typeof data !== 'object') return data;

  const key = Array.isArray(data.injuries)
    ? 'injuries'
    : Array.isArray(data.items)
      ? 'items'
      : null;

  if (!key) return data;

  const groups = data[key];
  const isGrouped = groups.some((entry) => entry && Array.isArray(entry.injuries));
  if (!isGrouped) return data;

  const eagles = groups.filter(isEaglesGroup);
  if (eagles.length === groups.length) return data;

  return { ...data, [key]: eagles };
}

function trimNews(data) {
  if (!data || typeof data !== 'object') return data;

  const key = Array.isArray(data.results)
    ? 'results'
    : Array.isArray(data.articles)
      ? 'articles'
      : null;

  if (!key || data[key].length <= MAX_NEWS_ITEMS) return data;
  return { ...data, [key]: data[key].slice(0, MAX_NEWS_ITEMS) };
}

function leadersCategoryKey(data) {
  if (Array.isArray(data?.categories)) return 'categories';
  if (Array.isArray(data?.leaders)) return 'leaders';
  return null;
}

function athleteIdFrom(athlete) {
  if (!athlete) return null;

  if (typeof athlete === 'string') {
    if (/^\d+$/.test(athlete)) return athlete;
    const match = athlete.match(/\/athletes\/(\d+)/);
    return match ? match[1] : null;
  }

  if (typeof athlete !== 'object') return null;
  if (typeof athlete.displayName === 'string' && athlete.displayName.trim()) return null;
  if (typeof athlete.fullName === 'string' && athlete.fullName.trim()) return null;
  if (athlete.id != null && /^\d+$/.test(String(athlete.id))) return String(athlete.id);
  if (typeof athlete.$ref === 'string') return athleteIdFrom(athlete.$ref);

  return null;
}

function athleteUrl(id) {
  // `id` is digits-only (checked by athleteIdFrom); the host/path are fixed.
  return `${CORE}/athletes/${id}`;
}

// ESPN's core team-leaders payload can reference athletes by `$ref` instead of
// embedding names. Resolve a bounded number of those references server-side so
// the browser does not need a second endpoint. Failures are best effort: the
// client simply omits leaders that still have no name.
async function enrichLeaders(data) {
  const key = leadersCategoryKey(data);
  if (!key) return data;

  const categories = data[key];
  const ids = new Set();

  for (const category of categories) {
    const leaders = Array.isArray(category?.leaders) ? category.leaders : [];
    for (const leader of leaders) {
      if (ids.size >= MAX_ATHLETE_LOOKUPS) break;
      const id = athleteIdFrom(leader?.athlete);
      if (id) ids.add(id);
    }
  }

  if (ids.size === 0) return data;

  const athletes = new Map();
  await Promise.all(
    [...ids].map(async (id) => {
      try {
        athletes.set(id, await fetchJson(athleteUrl(id)));
      } catch {
        // Best-effort enrichment only.
      }
    }),
  );

  if (athletes.size === 0) return data;

  const enriched = categories.map((category) => {
    const leaders = Array.isArray(category?.leaders) ? category.leaders : [];

    return {
      ...category,
      leaders: leaders.map((leader) => {
        const id = athleteIdFrom(leader?.athlete);
        const athlete = id ? athletes.get(id) : null;
        if (!athlete) return leader;

        const base =
          leader.athlete && typeof leader.athlete === 'object' ? leader.athlete : {};

        return {
          ...leader,
          athlete: {
            ...base,
            ...athlete,
            id: athlete.id ?? id,
            displayName: athlete.displayName ?? athlete.fullName ?? base.displayName,
          },
        };
      }),
    };
  });

  return { ...data, [key]: enriched };
}

const POST_PROCESS = {
  injuries: trimInjuries,
  leaders: enrichLeaders,
  news: trimNews,
};

export default async function handler(req, res) {
  if (req.method && req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.setHeader('Cache-Control', 'no-store');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const resource = getResourceKey(req);
  const urls = Object.prototype.hasOwnProperty.call(RESOURCES, resource)
    ? RESOURCES[resource]
    : null;

  if (!urls) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(400).json({ error: `Unknown resource: ${resource}` });
    return;
  }

  let lastError = null;

  for (const url of urls) {
    try {
      let data = await fetchJson(url);

      if (resource === 'injuries' && !hasUsableInjuryPayload(data)) {
        throw new Error('Upstream injury payload did not contain inline injuries');
      }

      const postProcess = POST_PROCESS[resource];
      if (postProcess) data = await postProcess(data);

      res.setHeader('Cache-Control', CACHE_CONTROL);
      res.status(200).json(data);
      return;
    } catch (error) {
      lastError = error;
    }
  }

  console.error(`[api/espn] ${resource} failed`, lastError);
  res.setHeader('Cache-Control', 'no-store');
  res.status(502).json({ error: 'Upstream ESPN request failed' });
}
