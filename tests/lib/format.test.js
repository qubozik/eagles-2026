import { describe, expect, it } from 'vitest';
import {
  formatDateOnly,
  formatExperience,
  formatGameDate,
  formatHeight,
  formatRecord,
  formatWeight,
  formatWinPct,
} from '../../src/lib/format';

describe('formatGameDate', () => {
  it('returns TBD for missing or invalid dates', () => {
    expect(formatGameDate(null)).toBe('TBD');
    expect(formatGameDate(undefined)).toBe('TBD');
    expect(formatGameDate('')).toBe('TBD');
    expect(formatGameDate('not-a-date')).toBe('TBD');
  });

  it('formats a kickoff in Eastern Time', () => {
    const formatted = formatGameDate('2026-09-13T17:00Z');
    expect(formatted).toMatch(/^Sun, Sep 13/);
    expect(formatted).toMatch(/1:00\s*PM/);
    expect(formatted).toMatch(/EDT$/);
  });

  it('uses standard time in the winter', () => {
    const formatted = formatGameDate('2026-12-20T18:00Z');
    expect(formatted).toMatch(/^Sun, Dec 20/);
    expect(formatted).toMatch(/1:00\s*PM/);
    expect(formatted).toMatch(/EST$/);
  });
});

describe('formatDateOnly', () => {
  it('formats date-only values without a timezone shift', () => {
    expect(formatDateOnly('2026-12-18')).toBe('Dec 18, 2026');
    expect(formatDateOnly('2026-01-01')).toBe('Jan 1, 2026');
  });

  it('formats ISO timestamps in UTC', () => {
    expect(formatDateOnly('2026-12-18T23:30:00Z')).toBe('Dec 18, 2026');
  });

  it('returns an em dash for missing or invalid values', () => {
    expect(formatDateOnly(null)).toBe('—');
    expect(formatDateOnly('')).toBe('—');
    expect(formatDateOnly('2026-02-30')).toBe('—');
    expect(formatDateOnly('nope')).toBe('—');
  });
});

describe('formatRecord', () => {
  it('formats records without ties', () => {
    expect(formatRecord({ wins: 10, losses: 4, ties: 0 })).toBe('10-4');
  });

  it('includes ties when present', () => {
    expect(formatRecord({ wins: 9, losses: 3, ties: 1 })).toBe('9-3-1');
  });

  it('handles missing values', () => {
    expect(formatRecord(null)).toBe('0-0');
  });
});

describe('formatWinPct', () => {
  it('formats 0-1 and percentage values', () => {
    expect(formatWinPct(0.714)).toBe('.714');
    expect(formatWinPct(71.4)).toBe('.714');
    expect(formatWinPct(1)).toBe('1.000');
    expect(formatWinPct(0)).toBe('.000');
  });

  it('returns an em dash for invalid values', () => {
    expect(formatWinPct(null)).toBe('—');
  });
});

describe('player measurements', () => {
  it('formats height, weight, and experience', () => {
    expect(formatHeight(73)).toBe(`6' 1"`);
    expect(formatHeight(72)).toBe(`6' 0"`);
    expect(formatHeight(null)).toBe('—');
    expect(formatWeight(223)).toBe('223 lbs');
    expect(formatWeight(null)).toBe('—');
    expect(formatExperience(0)).toBe('Rookie');
    expect(formatExperience(1)).toBe('1 yr');
    expect(formatExperience(6)).toBe('6 yrs');
    expect(formatExperience(null)).toBe('—');
  });
});
