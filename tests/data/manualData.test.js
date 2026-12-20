import { describe, expect, it } from 'vitest';
import newsItems from '../../src/data/news.json';
import injuryHistory from '../../src/data/injury-history.json';

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function isValidHttpUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function validateNews(items) {
  if (!Array.isArray(items)) return ['news.json: top-level value must be an array'];
  const errors = [];

  items.forEach((item, index) => {
    const at = `news.json[${index}]`;
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      errors.push(`${at}: must be an object`);
      return;
    }
    if (!isValidDateString(item.date)) {
      errors.push(`${at}.date: required YYYY-MM-DD date`);
    }
    if (!isNonEmptyString(item.headline)) {
      errors.push(`${at}.headline: required non-empty string`);
    }
    if (!isNonEmptyString(item.source)) {
      errors.push(`${at}.source: required non-empty string`);
    }
    if (!isValidHttpUrl(item.url)) {
      errors.push(`${at}.url: required http(s) URL`);
    }
  });

  return errors;
}

function validateInjuryHistory(items) {
  if (!Array.isArray(items)) {
    return ['injury-history.json: top-level value must be an array'];
  }
  const errors = [];

  items.forEach((item, index) => {
    const at = `injury-history.json[${index}]`;
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      errors.push(`${at}: must be an object`);
      return;
    }
    if (!isValidDateString(item.date)) {
      errors.push(`${at}.date: required YYYY-MM-DD date`);
    }
    if (!isNonEmptyString(item.player)) {
      errors.push(`${at}.player: required non-empty string`);
    }
    if (!isNonEmptyString(item.injury)) {
      errors.push(`${at}.injury: required non-empty string`);
    }
    if (!isNonEmptyString(item.status)) {
      errors.push(`${at}.status: required non-empty string`);
    }
    if (!Number.isInteger(item.gamesMissed) || item.gamesMissed < 0) {
      errors.push(`${at}.gamesMissed: required non-negative integer`);
    }
    if (item.note !== undefined && item.note !== null && typeof item.note !== 'string') {
      errors.push(`${at}.note: must be a string when present`);
    }
    if (
      item.sourceUrl !== undefined &&
      item.sourceUrl !== null &&
      item.sourceUrl !== '' &&
      !isValidHttpUrl(item.sourceUrl)
    ) {
      errors.push(`${at}.sourceUrl: must be an http(s) URL when present`);
    }
  });

  return errors;
}

describe('manual data files', () => {
  it('src/data/news.json passes schema validation', () => {
    const errors = validateNews(newsItems);
    expect(errors, errors.join('\n')).toEqual([]);
  });

  it('src/data/injury-history.json passes schema validation', () => {
    const errors = validateInjuryHistory(injuryHistory);
    expect(errors, errors.join('\n')).toEqual([]);
  });

  it('reports missing required fields clearly', () => {
    const newsErrors = validateNews([
      { date: '2026-12-18', headline: 'Missing URL', source: 'ESPN' },
    ]);
    expect(newsErrors.join('\n')).toMatch(/news\.json\[0\]\.url/);

    const injuryErrors = validateInjuryHistory([
      { date: '2026-12-18', player: 'Player', injury: 'Knee', status: 'Out' },
    ]);
    expect(injuryErrors.join('\n')).toMatch(/injury-history\.json\[0\]\.gamesMissed/);
  });
});
