export const EAGLES_TEAM_ID = '21';
export const EAGLES_ABBREVIATION = 'PHI';

// Fallback metadata for ESPN team ids. Site responses usually include team
// objects inline; core standings responses sometimes only include a team URL.
const NFL_TEAM_ABBREVIATIONS = {
  1: 'ATL',
  2: 'BUF',
  3: 'CHI',
  4: 'CIN',
  5: 'CLE',
  6: 'DAL',
  7: 'DEN',
  8: 'DET',
  9: 'GB',
  10: 'TEN',
  11: 'IND',
  12: 'KC',
  13: 'LV',
  14: 'LAR',
  15: 'MIA',
  16: 'MIN',
  17: 'NE',
  18: 'NO',
  19: 'NYG',
  20: 'NYJ',
  21: 'PHI',
  22: 'ARI',
  23: 'PIT',
  24: 'LAC',
  25: 'SF',
  26: 'SEA',
  27: 'TB',
  28: 'WSH',
  29: 'CAR',
  30: 'JAX',
  33: 'BAL',
  34: 'HOU',
};

const INJURY_STATUS_WORDS =
  /^(out|questionable|doubtful|probable|day[- ]to[- ]day|injured reserve|ir|active|unknown)$/i;

function toNumber(raw) {
  if (raw == null || raw === '') return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;

  if (typeof raw === 'string') {
    const cleaned = raw.replace(/,/g, '').trim();
    if (!cleaned) return null;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  }

  if (typeof raw === 'object' && raw.value != null) return toNumber(raw.value);
  return null;
}

function textOf(value) {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number') return String(value);

  if (value && typeof value === 'object') {
    return textOf(
      value.displayName ?? value.name ?? value.description ?? value.abbreviation ?? '',
    );
  }

  return '';
}

function pickLogo(team, abbreviation) {
  if (team && typeof team === 'object') {
    if (Array.isArray(team.logos) && team.logos.length > 0) {
      const preferred =
        team.logos.find(
          (logo) => Array.isArray(logo?.rel) && logo.rel.includes('default'),
        ) || team.logos.find((logo) => typeof logo?.href === 'string' && logo.href);
      if (preferred?.href) return preferred.href;
    }

    if (typeof team.logo === 'string' && team.logo.trim()) return team.logo;
  }

  if (typeof abbreviation === 'string' && abbreviation.trim()) {
    return `https://a.espncdn.com/i/teamlogos/nfl/500/${abbreviation
      .trim()
      .toLowerCase()}.png`;
  }

  return null;
}

function extractTeamId(value) {
  if (typeof value !== 'string') return '';
  const uid = value.match(/~t:(\d+)/);
  if (uid) return uid[1];
  const path = value.match(/\/teams\/(\d+)/);
  if (path) return path[1];
  return /^\d+$/.test(value) ? value : '';
}

function teamRefFromTeam(team, fallbackId = '') {
  const source = team && typeof team === 'object' ? team : {};
  let id = source.id != null ? String(source.id) : String(fallbackId || '');
  let abbreviation = String(source.abbreviation ?? '').trim().toUpperCase();

  if (!id) id = extractTeamId(source.uid ?? source.$ref ?? '');
  if (!abbreviation && id && NFL_TEAM_ABBREVIATIONS[id]) {
    abbreviation = NFL_TEAM_ABBREVIATIONS[id];
  }

  const name =
    textOf(source.displayName) ||
    [textOf(source.location), textOf(source.name)].filter(Boolean).join(' ') ||
    textOf(source.shortDisplayName) ||
    abbreviation ||
    'Unknown team';

  return {
    id,
    abbreviation,
    name,
    logo: pickLogo(source, abbreviation),
  };
}

function isEaglesTeam(team) {
  return Boolean(
    team &&
      (String(team.id ?? '') === EAGLES_TEAM_ID ||
        String(team.abbreviation ?? '').toUpperCase() === EAGLES_ABBREVIATION),
  );
}

function eaglesIdentity(value) {
  if (!value || typeof value !== 'object') return null;

  if (String(value.id ?? '') === EAGLES_TEAM_ID) return true;

  if (value.abbreviation != null && String(value.abbreviation).trim()) {
    return String(value.abbreviation).trim().toUpperCase() === EAGLES_ABBREVIATION;
  }

  const name = textOf(value.displayName) || textOf(value.name);
  if (name) return /^(philadelphia )?eagles$/i.test(name) || /philadelphia eagles/i.test(name);

  if (value.id != null) return false;
  return null;
}

function normalizeGameStatus(status) {
  const type =
    status?.type && typeof status.type === 'object' ? status.type : status || {};
  const name = String(type.name ?? '').toUpperCase();
  const state = String(type.state ?? '').toLowerCase();

  if (
    status?.completed === true ||
    type.completed === true ||
    name === 'STATUS_FINAL' ||
    name.startsWith('STATUS_FINAL')
  ) {
    return 'final';
  }

  if (name === 'STATUS_POSTPONED') return 'postponed';
  if (name === 'STATUS_CANCELED' || name === 'STATUS_CANCELLED') return 'canceled';

  if (
    state === 'in' ||
    name === 'STATUS_IN_PROGRESS' ||
    name === 'STATUS_HALFTIME' ||
    name === 'STATUS_END_PERIOD'
  ) {
    return 'in-progress';
  }

  return 'scheduled';
}

function normalizeSeasonType(seasonType) {
  if (!seasonType) return 'regular';
  if (typeof seasonType === 'string') {
    return /post/i.test(seasonType) ? 'postseason' : 'regular';
  }

  const id = String(seasonType.id ?? seasonType.type ?? '');
  const abbreviation = String(seasonType.abbreviation ?? '').toLowerCase();
  const name = String(seasonType.name ?? '').toLowerCase();

  if (id === '3' || abbreviation === 'post' || name.includes('post')) {
    return 'postseason';
  }

  return 'regular';
}

function normalizeGameDate(event, competition) {
  const timeValid = event?.timeValid ?? competition?.timeValid;
  if (timeValid === false) return null;

  const raw = event?.date ?? competition?.date ?? null;
  if (typeof raw !== 'string' || !raw.trim()) return null;

  const timestamp = Date.parse(raw);
  return Number.isNaN(timestamp) ? null : raw;
}

function normalizeBroadcast(competition, event) {
  const broadcasts = [
    ...(Array.isArray(competition?.broadcasts) ? competition.broadcasts : []),
    ...(Array.isArray(event?.broadcasts) ? event.broadcasts : []),
  ];
  const names = [];

  for (const broadcast of broadcasts) {
    if (!broadcast || typeof broadcast !== 'object') continue;

    if (Array.isArray(broadcast.names)) {
      for (const name of broadcast.names) {
        if (typeof name === 'string' && name.trim()) names.push(name.trim());
      }
    }

    const mediaName = broadcast.media?.shortName ?? broadcast.media?.name;
    if (typeof mediaName === 'string' && mediaName.trim()) {
      names.push(mediaName.trim());
    }
  }

  const unique = [...new Set(names)];
  if (unique.length > 0) return unique.join(', ');

  const single = competition?.broadcast ?? event?.broadcast;
  return typeof single === 'string' && single.trim() ? single.trim() : null;
}

function computeResult({ home, away, homeScore, awayScore, status }) {
  if (status !== 'final' || homeScore == null || awayScore == null) return null;

  const homeIsEagles = isEaglesTeam(home);
  const awayIsEagles = isEaglesTeam(away);
  if (!homeIsEagles && !awayIsEagles) return null;

  const eaglesScore = homeIsEagles ? homeScore : awayScore;
  const opponentScore = homeIsEagles ? awayScore : homeScore;

  if (eaglesScore > opponentScore) return 'W';
  if (eaglesScore < opponentScore) return 'L';
  return 'T';
}

function normalizeGame(event) {
  if (!event || typeof event !== 'object') return null;

  const competition = Array.isArray(event.competitions)
    ? event.competitions[0]
    : event.competition;
  if (!competition) return null;

  const competitors = Array.isArray(competition.competitors)
    ? competition.competitors
    : [];
  if (competitors.length < 2) return null;

  const homeCompetitor =
    competitors.find((competitor) => competitor?.homeAway === 'home') || competitors[0];
  const awayCompetitor =
    competitors.find((competitor) => competitor?.homeAway === 'away') ||
    competitors.find((competitor) => competitor && competitor !== homeCompetitor) ||
    null;
  if (!homeCompetitor || !awayCompetitor) return null;

  const home = teamRefFromTeam(homeCompetitor.team, homeCompetitor.id);
  const away = teamRefFromTeam(awayCompetitor.team, awayCompetitor.id);
  const status = normalizeGameStatus(competition.status ?? event.status);
  const seasonType = normalizeSeasonType(event.seasonType ?? competition.seasonType);
  const weekRaw = event.week?.number ?? competition.week?.number;
  const week =
    weekRaw != null && Number.isFinite(Number(weekRaw)) ? Number(weekRaw) : null;

  let homeScore = toNumber(homeCompetitor.score);
  let awayScore = toNumber(awayCompetitor.score);
  if (status === 'scheduled' || status === 'postponed' || status === 'canceled') {
    homeScore = null;
    awayScore = null;
  }

  const result = computeResult({ home, away, homeScore, awayScore, status });
  const id = event.id ?? competition.id;

  return {
    id: String(id ?? `${seasonType}-${week ?? 'tbd'}-${away.abbreviation}-${home.abbreviation}`),
    week,
    seasonType,
    date: normalizeGameDate(event, competition),
    home,
    away,
    homeScore,
    awayScore,
    status,
    result,
    broadcast: normalizeBroadcast(competition, event),
  };
}

function compareGames(a, b) {
  const seasonA = a.seasonType === 'postseason' ? 1 : 0;
  const seasonB = b.seasonType === 'postseason' ? 1 : 0;
  if (seasonA !== seasonB) return seasonA - seasonB;

  const weekA = a.week ?? Number.MAX_SAFE_INTEGER;
  const weekB = b.week ?? Number.MAX_SAFE_INTEGER;
  if (weekA !== weekB) return weekA - weekB;

  const dateA = a.date ? Date.parse(a.date) : Number.MAX_SAFE_INTEGER;
  const dateB = b.date ? Date.parse(b.date) : Number.MAX_SAFE_INTEGER;
  if (dateA !== dateB) return dateA - dateB;

  return String(a.id).localeCompare(String(b.id));
}

/** Normalize the team schedule payload into chronological Game objects. */
export function normalizeGames(payload) {
  const events = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.events)
      ? payload.events
      : [];

  return events
    .map((event) => normalizeGame(event))
    .filter(
      (game) => game && (isEaglesTeam(game.home) || isEaglesTeam(game.away)),
    )
    .sort(compareGames);
}

/**
 * Count final results from normalized games. NFL records are regular-season
 * records by default; pass { includePostseason: true } to count playoff games.
 */
export function getRecord(games, { includePostseason = false } = {}) {
  const record = { wins: 0, losses: 0, ties: 0 };

  for (const game of Array.isArray(games) ? games : []) {
    if (!game) continue;
    if (!includePostseason && game.seasonType === 'postseason') continue;
    if (game.status && game.status !== 'final') continue;

    if (game.result === 'W') record.wins += 1;
    else if (game.result === 'L') record.losses += 1;
    else if (game.result === 'T') record.ties += 1;
  }

  return record;
}

/**
 * Weeks missing between Week 1 and the latest regular-season week present.
 * A full team schedule has 17 games across 18 weeks, so the gap is the bye.
 */
export function getByeWeeks(games) {
  const weeks = new Set();
  let maxWeek = 0;

  for (const game of Array.isArray(games) ? games : []) {
    if (!game || game.seasonType === 'postseason') continue;
    const week = Number(game.week);
    if (Number.isInteger(week) && week >= 1) {
      weeks.add(week);
      if (week > maxWeek) maxWeek = week;
    }
  }

  if (maxWeek === 0) return [];

  const byes = [];
  for (let week = 1; week <= maxWeek; week += 1) {
    if (!weeks.has(week)) byes.push(week);
  }
  return byes;
}

function collectStandingsEntries(node, out) {
  if (!node || typeof node !== 'object') return out;

  if (Array.isArray(node)) {
    for (const item of node) collectStandingsEntries(item, out);
    return out;
  }

  const entries = node.standings?.entries;
  if (Array.isArray(entries)) out.push(...entries);

  if (Array.isArray(node.children)) {
    for (const child of node.children) collectStandingsEntries(child, out);
  }

  if (Array.isArray(node.groups)) {
    for (const group of node.groups) collectStandingsEntries(group, out);
  }

  return out;
}

function extractStandingsTeam(entry) {
  const raw = entry?.team ?? entry?.teamId ?? entry?.team_id ?? '';
  let id = '';
  let abbreviation = '';
  let logo = null;

  if (raw && typeof raw === 'object') {
    id = raw.id != null ? String(raw.id) : extractTeamId(raw.$ref ?? raw.uid ?? '');
    abbreviation = String(raw.abbreviation ?? '').trim().toUpperCase();
    logo = pickLogo(raw, abbreviation);
  } else if (typeof raw === 'string') {
    id = extractTeamId(raw);
  }

  if (!id) id = String(entry?.teamId ?? entry?.team_id ?? '');
  if (!abbreviation && id && NFL_TEAM_ABBREVIATIONS[id]) {
    abbreviation = NFL_TEAM_ABBREVIATIONS[id];
  }
  if (!logo) logo = pickLogo(null, abbreviation);

  return { teamId: id, abbreviation, logo };
}

function standingStat(entry, names) {
  const stats = Array.isArray(entry?.stats) ? entry.stats : [];

  for (const name of names) {
    const stat = stats.find(
      (candidate) =>
        candidate && (candidate.name === name || candidate.abbreviation === name),
    );
    if (!stat) continue;

    const value = toNumber(stat.value);
    if (value != null) return value;

    const display = toNumber(stat.displayValue);
    if (display != null) return display;
  }

  return null;
}

/** Normalize site or core standings payloads into a flat list of rows. */
export function normalizeStandings(payload) {
  const entries = collectStandingsEntries(payload, []);
  const rows = new Map();

  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') continue;

    const team = extractStandingsTeam(entry);
    const key = team.teamId || team.abbreviation;
    if (!key || rows.has(key)) continue;

    const wins = standingStat(entry, ['wins']) ?? 0;
    const losses = standingStat(entry, ['losses']) ?? 0;
    const ties = standingStat(entry, ['ties']) ?? 0;
    const games = wins + losses + ties;

    let winPct = standingStat(entry, [
      'winPercent',
      'winPct',
      'winningPercentage',
      'winPercentage',
    ]);
    if (winPct == null) winPct = games > 0 ? (wins + 0.5 * ties) / games : 0;
    if (winPct > 1) winPct /= 100;

    rows.set(key, {
      teamId: team.teamId,
      abbreviation: team.abbreviation,
      logo: team.logo,
      wins,
      losses,
      ties,
      winPct: Math.round(winPct * 1000) / 1000,
    });
  }

  return [...rows.values()];
}

function flattenRosterAthletes(list, inheritedPosition, out) {
  if (!Array.isArray(list)) return;

  for (const item of list) {
    if (!item || typeof item !== 'object') continue;

    const itemPosition = item.position ?? inheritedPosition;

    if (Array.isArray(item.items)) {
      flattenRosterAthletes(item.items, itemPosition, out);
      continue;
    }

    if (Array.isArray(item.athletes)) {
      flattenRosterAthletes(item.athletes, itemPosition, out);
      continue;
    }

    out.push({ athlete: item, positionFallback: itemPosition });
  }
}

function normalizePosition(raw) {
  if (typeof raw === 'string') return raw.trim().toUpperCase();
  if (raw && typeof raw === 'object') {
    return String(raw.abbreviation ?? raw.name ?? raw.displayName ?? '')
      .trim()
      .toUpperCase();
  }
  return '';
}

function normalizeHeight(raw) {
  if (raw == null) return null;

  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;

    const numeric = Number(trimmed);
    if (Number.isFinite(numeric)) return numeric;

    const match = trimmed.match(/^(\d+)\s*'\s*(\d+)?/);
    if (match) return Number(match[1]) * 12 + Number(match[2] ?? 0);
    return null;
  }

  if (typeof raw === 'object' && raw.value != null) return normalizeHeight(raw.value);
  return toNumber(raw);
}

function normalizeWeight(raw) {
  if (raw == null) return null;
  if (typeof raw === 'object' && raw.value != null) return normalizeWeight(raw.value);

  if (typeof raw === 'string') {
    const match = raw.replace(/,/g, '').match(/-?\d+(\.\d+)?/);
    return match ? Number(match[0]) : null;
  }

  return toNumber(raw);
}

function normalizeExperience(raw) {
  if (raw == null || raw === '') return null;
  if (typeof raw === 'string' && /rookie/i.test(raw)) return 0;
  if (typeof raw === 'object' && raw.years != null) return toNumber(raw.years);
  return toNumber(raw);
}

function normalizeAthleteStatus(raw) {
  return textOf(raw) || 'Active';
}

/** Normalize the team roster payload into Player objects. */
export function normalizeRoster(payload) {
  const athletes = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.athletes)
      ? payload.athletes
      : Array.isArray(payload?.items)
        ? payload.items
        : [];

  const flattened = [];
  flattenRosterAthletes(athletes, null, flattened);

  return flattened.map(({ athlete, positionFallback }) => {
    const name =
      textOf(athlete.fullName) ||
      textOf(athlete.displayName) ||
      [textOf(athlete.firstName), textOf(athlete.lastName)].filter(Boolean).join(' ') ||
      'Unknown player';
    const position = normalizePosition(athlete.position ?? positionFallback);
    const jersey =
      athlete.jersey != null && String(athlete.jersey).trim()
        ? String(athlete.jersey).trim()
        : '';
    const id = String(
      athlete.id ?? `${name}-${position || 'pos'}-${jersey || 'jersey'}`,
    );

    return {
      id,
      name,
      position,
      jersey,
      height: normalizeHeight(athlete.height),
      weight: normalizeWeight(athlete.weight),
      age: toNumber(athlete.age),
      experience: normalizeExperience(athlete.experience),
      status: normalizeAthleteStatus(athlete.status),
    };
  });
}

function collectInjuryRecords(payload) {
  const records = [];

  let rootList = [];
  if (Array.isArray(payload)) rootList = payload;
  else if (Array.isArray(payload?.injuries)) rootList = payload.injuries;
  else if (Array.isArray(payload?.items)) rootList = payload.items;
  else if (payload && typeof payload === 'object' && (payload.athlete || payload.player)) {
    rootList = [payload];
  }

  for (const entry of rootList) {
    if (!entry || typeof entry !== 'object') continue;

    if (Array.isArray(entry.injuries)) {
      const identity = eaglesIdentity(entry);
      if (identity === false) continue;

      for (const injury of entry.injuries) {
        if (injury && typeof injury === 'object') {
          records.push({ injury, group: entry });
        }
      }
    } else if (entry.athlete || entry.player || entry.status) {
      records.push({ injury: entry, group: null });
    }
  }

  return records;
}

function normalizeInjury(injury) {
  const athlete =
    injury.athlete && typeof injury.athlete === 'object' ? injury.athlete : {};
  const athleteId = String(
    athlete.id ?? injury.athleteId ?? injury.playerId ?? '',
  );
  const name =
    textOf(athlete.displayName) ||
    textOf(athlete.fullName) ||
    [textOf(athlete.firstName), textOf(athlete.lastName)].filter(Boolean).join(' ') ||
    textOf(injury.playerName) ||
    textOf(injury.name) ||
    'Unknown player';

  let position = '';
  if (athlete.position && typeof athlete.position === 'object') {
    position = normalizePosition(athlete.position);
  } else {
    position = normalizePosition(athlete.position ?? injury.position);
  }

  const typeText = textOf(injury.type);
  let status = textOf(injury.status);
  if (!status && INJURY_STATUS_WORDS.test(typeText)) status = typeText;
  if (!status) status = 'Unknown';

  const details =
    injury.details && typeof injury.details === 'object' ? injury.details : {};
  let type = textOf(details.type) || textOf(details.injuryType);
  if (!type && typeText && !INJURY_STATUS_WORDS.test(typeText)) type = typeText;

  const detail =
    textOf(injury.detail) ||
    textOf(injury.description) ||
    textOf(details.detail) ||
    textOf(details.location);

  const updatedRaw = injury.updated ?? injury.updatedAt ?? injury.date ?? null;
  const updatedAt =
    typeof updatedRaw === 'string' && updatedRaw.trim() ? updatedRaw.trim() : null;

  return {
    athleteId,
    name,
    position,
    status,
    type: type || '',
    detail: detail || '',
    updatedAt,
  };
}

/** Normalize live injury payloads, keeping only Philadelphia Eagles rows. */
export function normalizeInjuries(payload) {
  const records = collectInjuryRecords(payload);
  const result = [];

  for (const { injury, group } of records) {
    const athlete =
      injury.athlete && typeof injury.athlete === 'object' ? injury.athlete : {};
    const teamIdentity = eaglesIdentity(athlete.team ?? injury.team);

    if (teamIdentity === false) continue;
    if (teamIdentity == null && group && eaglesIdentity(group) === false) continue;

    result.push(normalizeInjury(injury));
  }

  return result;
}

function newsLink(item) {
  const fromWeb = item?.links?.web?.href ?? item?.links?.web?.url;
  if (typeof fromWeb === 'string' && fromWeb.trim()) return fromWeb.trim();

  if (Array.isArray(item?.links)) {
    const link = item.links.find(
      (candidate) => typeof candidate?.href === 'string' && candidate.href.trim(),
    );
    if (link) return link.href.trim();
  }

  const fallback = item?.link ?? item?.url ?? item?.href ?? null;
  return typeof fallback === 'string' && fallback.trim() ? fallback.trim() : '';
}

function newsSource(item) {
  return (
    textOf(item?.source) ||
    textOf(item?.provider) ||
    textOf(item?.provider?.name) ||
    'ESPN'
  );
}

function newsPublished(item) {
  const raw = item?.published ?? item?.publishedAt ?? item?.date ?? null;
  return typeof raw === 'string' && raw.trim() ? raw.trim() : null;
}

/** Normalize the ESPN news feed, newest first. Items without a link are dropped. */
export function normalizeNews(payload) {
  const rawItems = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.results)
      ? payload.results
      : Array.isArray(payload?.articles)
        ? payload.articles
        : [];

  return rawItems
    .map((item) => {
      if (!item || typeof item !== 'object') return null;

      const headline = textOf(item.headline) || textOf(item.title);
      const link = newsLink(item);
      if (!headline || !link) return null;

      return {
        headline,
        description: textOf(item.description) || textOf(item.summary) || '',
        published: newsPublished(item),
        source: newsSource(item),
        link,
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      const timeA = a.published ? Date.parse(a.published) : NaN;
      const timeB = b.published ? Date.parse(b.published) : NaN;
      const valueA = Number.isNaN(timeA) ? -Infinity : timeA;
      const valueB = Number.isNaN(timeB) ? -Infinity : timeB;
      return valueB - valueA;
    });
}

function collectStats(node, out) {
  if (!node || typeof node !== 'object') return out;

  if (Array.isArray(node)) {
    for (const item of node) collectStats(item, out);
    return out;
  }

  if (Array.isArray(node.stats)) {
    for (const stat of node.stats) {
      if (stat && typeof stat === 'object' && (stat.name || stat.abbreviation)) {
        out.push(stat);
      }
    }
  }

  if (Array.isArray(node.categories)) collectStats(node.categories, out);
  if (node.splits) collectStats(node.splits, out);
  if (node.statistics) collectStats(node.statistics, out);
  if (node.results) collectStats(node.results, out);
  if (Array.isArray(node.groups)) collectStats(node.groups, out);

  return out;
}

function statFromMap(map, names) {
  for (const name of names) {
    if (map.has(name)) return map.get(name);
  }
  return null;
}

/** Normalize team statistics into a small, display-friendly summary. */
export function normalizeTeamStats(payload) {
  const statMap = new Map();

  for (const stat of collectStats(payload, [])) {
    const name = String(stat.name ?? stat.abbreviation ?? '').trim();
    if (!name || statMap.has(name)) continue;

    const value = toNumber(stat.value) ?? toNumber(stat.displayValue);
    if (value != null) statMap.set(name, value);
  }

  const wins = statFromMap(statMap, ['wins']) ?? 0;
  const losses = statFromMap(statMap, ['losses']) ?? 0;
  const ties = statFromMap(statMap, ['ties']) ?? 0;
  const pointsFor = statFromMap(statMap, ['pointsFor', 'pointsScored']);
  const pointsAgainst = statFromMap(statMap, ['pointsAgainst', 'pointsAllowed']);
  const passingYards = statFromMap(statMap, [
    'passingYards',
    'netPassingYards',
    'totalPassingYards',
  ]);
  const rushingYards = statFromMap(statMap, ['rushingYards', 'totalRushingYards']);
  const explicitTotal = statFromMap(statMap, ['totalYards', 'totalOffensiveYards']);
  const totalYards =
    explicitTotal ??
    (passingYards != null && rushingYards != null
      ? passingYards + rushingYards
      : null);

  return {
    wins,
    losses,
    ties,
    pointsFor,
    pointsAgainst,
    totalYards,
    passingYards,
    rushingYards,
    yardsAllowed: statFromMap(statMap, [
      'yardsAllowed',
      'totalYardsAllowed',
      'netYardsAllowed',
    ]),
    sacks: statFromMap(statMap, ['sacks']),
    takeaways: statFromMap(statMap, ['takeaways', 'totalTakeaways']),
  };
}

const LEADER_CATEGORY_LABELS = {
  passingLeader: 'Passing',
  rushingLeader: 'Rushing',
  receivingLeader: 'Receiving',
  sacksLeader: 'Sacks',
  interceptionsLeader: 'Interceptions',
  tacklesLeader: 'Tackles',
  scoringLeader: 'Scoring',
  passing: 'Passing',
  rushing: 'Rushing',
  receiving: 'Receiving',
  sacks: 'Sacks',
};

function leaderCategoryLabel(category) {
  if (typeof category === 'string') return category;

  const name = String(category?.name ?? '').trim();
  if (name && LEADER_CATEGORY_LABELS[name]) return LEADER_CATEGORY_LABELS[name];

  const displayName = textOf(category?.displayName);
  if (displayName) return displayName.replace(/\s+leader$/i, '');

  const base = name.replace(/Leader$/i, '');
  if (!base) return 'Leaders';
  return base.charAt(0).toUpperCase() + base.slice(1);
}

function leaderName(leader) {
  const athlete = leader?.athlete;
  if (!athlete || typeof athlete !== 'object') {
    return textOf(leader?.athleteName) || textOf(leader?.playerName) || '';
  }

  return (
    textOf(athlete.displayName) ||
    textOf(athlete.fullName) ||
    textOf(athlete.shortName) ||
    [textOf(athlete.firstName), textOf(athlete.lastName)].filter(Boolean).join(' ') ||
    textOf(athlete.name) ||
    ''
  );
}

/** Normalize team stat leaders. Leaders without a resolvable athlete name are skipped. */
export function normalizeLeaders(payload) {
  const categories = Array.isArray(payload?.categories)
    ? payload.categories
    : Array.isArray(payload?.leaders)
      ? payload.leaders
      : [];

  const rows = [];

  for (const category of categories) {
    if (!category || typeof category !== 'object') continue;
    if (!Array.isArray(category.leaders)) continue;

    const categoryLabel = leaderCategoryLabel(category);
    const sortedLeaders = category.leaders
      .map((leader, index) => ({
        leader,
        index,
        rank: toNumber(leader?.rank) ?? index + 1,
      }))
      .sort((a, b) => a.rank - b.rank || a.index - b.index);

    for (const { leader, rank } of sortedLeaders) {
      if (!leader || typeof leader !== 'object') continue;

      const name = leaderName(leader);
      if (!name) continue;

      const rawValue = leader.displayValue ?? leader.value ?? '';
      rows.push({
        category: categoryLabel,
        name,
        value: typeof rawValue === 'string' ? rawValue : String(rawValue),
        rank,
      });
    }
  }

  return rows;
}

/**
 * Derive the latest status per player from the manually maintained injury log.
 * Used as a fallback summary when the live report is unavailable.
 */
export function getCurrentInjuryStatuses(history) {
  const entries = (Array.isArray(history) ? history : []).filter(
    (entry) => entry && typeof entry === 'object',
  );
  const sorted = [...entries].sort((a, b) =>
    String(b.date ?? '').localeCompare(String(a.date ?? '')),
  );

  const totals = new Map();
  for (const entry of sorted) {
    const key = String(entry.player ?? '').trim().toLowerCase();
    if (!key) continue;
    totals.set(key, (totals.get(key) ?? 0) + (toNumber(entry.gamesMissed) ?? 0));
  }

  const seen = new Set();
  const current = [];

  for (const entry of sorted) {
    const key = String(entry.player ?? '').trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);

    current.push({
      player: entry.player,
      injury: entry.injury ?? '',
      status: entry.status ?? '',
      date: entry.date ?? '',
      gamesMissed: toNumber(entry.gamesMissed) ?? 0,
      totalGamesMissed: totals.get(key) ?? 0,
    });
  }

  return current;
}
