const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function isValidDate(date) {
  return date instanceof Date && !Number.isNaN(date.getTime());
}

/**
 * Format an ISO kickoff timestamp in Eastern Time, or return "TBD" when a
 * game has no confirmed kickoff (flex scheduling, missing date, bad input).
 */
export function formatGameDate(value) {
  if (typeof value !== 'string' || !value.trim()) return 'TBD';

  const date = new Date(value);
  if (!isValidDate(date)) return 'TBD';

  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: 'America/New_York',
      timeZoneName: 'short',
    }).formatToParts(date);

    const part = (type) => parts.find((item) => item.type === type)?.value ?? '';
    const time = [part('hour'), part('minute')].filter(Boolean).join(':');
    const clock = [time, part('dayPeriod')].filter(Boolean).join(' ');
    const day = `${part('weekday')}, ${part('month')} ${part('day')}`;
    const zone = part('timeZoneName');

    return zone ? `${day} · ${clock} ${zone}` : `${day} · ${clock}`;
  } catch {
    return 'TBD';
  }
}

/**
 * Format a date-only value (YYYY-MM-DD) or ISO timestamp as "Dec 18, 2026".
 * Date-only input is treated as UTC so it never shifts a day in local time.
 */
export function formatDateOnly(value) {
  if (typeof value !== 'string' || !value.trim()) return '—';

  const trimmed = value.trim();
  const dateOnlyMatch = trimmed.match(DATE_ONLY_PATTERN);
  let date;

  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    date = new Date(Date.UTC(year, month - 1, day));

    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      return '—';
    }
  } else {
    date = new Date(trimmed);
    if (!isValidDate(date)) return '—';
  }

  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    }).formatToParts(date);

    const part = (type) => parts.find((item) => item.type === type)?.value ?? '';
    return `${part('month')} ${part('day')}, ${part('year')}`;
  } catch {
    return '—';
  }
}

/** Format a win-loss(-tie) record, e.g. "10-4" or "10-4-1". */
export function formatRecord(record) {
  const safe = (value) => {
    const number = Number(value ?? 0);
    return Number.isFinite(number) ? number : 0;
  };

  const wins = safe(record?.wins);
  const losses = safe(record?.losses);
  const ties = safe(record?.ties);

  return ties > 0 ? `${wins}-${losses}-${ties}` : `${wins}-${losses}`;
}

/** Format a 0-1 win percentage as ".714" (accepts 71.4 as well). */
export function formatWinPct(value) {
  if (value == null || value === '') return '—';

  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  const normalized = number > 1 ? number / 100 : number;
  return normalized.toFixed(3).replace(/^0/, '');
}

/** Format an inch measurement as 6' 1". */
export function formatHeight(inches) {
  const number = Number(inches);
  if (!Number.isFinite(number) || number <= 0) return '—';

  const total = Math.round(number);
  const feet = Math.floor(total / 12);
  const remainder = total % 12;
  return `${feet}' ${remainder}"`;
}

/** Format a weight in pounds. */
export function formatWeight(pounds) {
  const number = Number(pounds);
  if (!Number.isFinite(number) || number <= 0) return '—';
  return `${Math.round(number)} lbs`;
}

/** Format seasons of experience: 0 = Rookie, 1 = 1 yr, 6 = 6 yrs. */
export function formatExperience(years) {
  if (years == null || years === '') return '—';

  const number = Number(years);
  if (!Number.isFinite(number) || number < 0) return '—';

  const rounded = Math.round(number);
  if (rounded === 0) return 'Rookie';
  return `${rounded} yr${rounded === 1 ? '' : 's'}`;
}
