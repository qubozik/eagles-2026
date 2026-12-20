import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import Schedule from '../../src/pages/Schedule.jsx';
import { ApiError } from '../../src/lib/api';
import scheduleFixture from '../fixtures/schedule.json';
import { mockEspn, renderPage } from './testUtils.jsx';

vi.mock('../../src/lib/api', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, fetchEspn: vi.fn() };
});

describe('Schedule page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders weeks, a bye week, TBD kickoff, results, and postseason games', async () => {
    mockEspn({ schedule: scheduleFixture });
    renderPage(<Schedule />);

    expect(
      await screen.findByRole('heading', { level: 1, name: /2026 schedule & results/i }),
    ).toBeInTheDocument();

    expect(await screen.findByRole('heading', { name: 'Week 1' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Week 2' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Week 3' })).toBeInTheDocument();
    expect(screen.getByText('Bye week — no game scheduled.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Week 5' })).toBeInTheDocument();
    expect(screen.getByText('TBD')).toBeInTheDocument();

    expect(screen.getAllByText('W')).toHaveLength(2);
    expect(screen.getByText('L')).toBeInTheDocument();
    expect(screen.getByText(/regular-season record: 2-1/i)).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { level: 2, name: 'Postseason' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Postseason Week 1' })).toBeInTheDocument();
    expect(screen.getByText('Tampa Bay Buccaneers')).toBeInTheDocument();
  });

  it('shows an empty state when there are no games', async () => {
    mockEspn({ schedule: { events: [] } });
    renderPage(<Schedule />);

    expect(await screen.findByText('No games found')).toBeInTheDocument();
  });

  it('shows a friendly error state when the schedule request fails', async () => {
    mockEspn({
      schedule: new ApiError(
        "ESPN's data service isn't responding right now. Please try again shortly.",
        502,
      ),
    });
    renderPage(<Schedule />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/something went wrong/i);
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });
});
