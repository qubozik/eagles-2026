import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import Stats from '../../src/pages/Stats.jsx';
import { ApiError } from '../../src/lib/api';
import scheduleFixture from '../fixtures/schedule.json';
import teamStatsFixture from '../fixtures/teamStats.json';
import leadersFixture from '../fixtures/leaders.json';
import standingsFixture from '../fixtures/standings.json';
import { mockEspn, renderPage } from './testUtils.jsx';

vi.mock('../../src/lib/api', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, fetchEspn: vi.fn() };
});

describe('Stats page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows record, team stats, leaders, and NFC East standings', async () => {
    mockEspn({
      schedule: scheduleFixture,
      teamStats: teamStatsFixture,
      leaders: leadersFixture,
      standings: standingsFixture,
    });
    renderPage(<Stats />);

    expect(
      await screen.findByRole('heading', { level: 1, name: '2026 Team Stats' }),
    ).toBeInTheDocument();

    expect(await screen.findByText('2-1')).toBeInTheDocument();
    expect(await screen.findByText('5,170')).toBeInTheDocument();
    expect(screen.getByText('Points for')).toBeInTheDocument();
    expect(screen.getByText('Jalen Hurts')).toBeInTheDocument();
    expect(screen.getByText('3,210 YDS')).toBeInTheDocument();

    const standings = screen.getByRole('region', { name: 'NFC East standings' });
    expect(within(standings).getByText('PHI')).toBeInTheDocument();
    expect(within(standings).getByText('10')).toBeInTheDocument();
    expect(within(standings).getByText('.714')).toBeInTheDocument();
  });

  it('shows friendly error states when every request fails', async () => {
    const failure = new ApiError('ESPN is unavailable.', 502);
    mockEspn({
      schedule: failure,
      teamStats: failure,
      leaders: failure,
      standings: failure,
    });
    renderPage(<Stats />);

    const alerts = await screen.findAllByRole('alert');
    expect(alerts.length).toBeGreaterThan(0);
    expect(alerts[0]).toHaveTextContent(/something went wrong/i);
  });
});
