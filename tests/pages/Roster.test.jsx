import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import Roster from '../../src/pages/Roster.jsx';
import { ApiError } from '../../src/lib/api';
import rosterFixture from '../fixtures/roster.json';
import { mockEspn, renderPage } from './testUtils.jsx';

vi.mock('../../src/lib/api', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, fetchEspn: vi.fn() };
});

describe('Roster page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('groups players by position and shows jersey, age, experience, and status', async () => {
    mockEspn({ roster: rosterFixture });
    renderPage(<Roster />);

    expect(
      await screen.findByRole('heading', { level: 1, name: '2026 Roster' }),
    ).toBeInTheDocument();

    const hurts = await screen.findByText('Jalen Hurts');
    const row = hurts.closest('tr');
    expect(row).not.toBeNull();
    expect(within(row).getByText('1')).toBeInTheDocument();
    expect(within(row).getByText('QB')).toBeInTheDocument();
    expect(within(row).getByText('28')).toBeInTheDocument();
    expect(within(row).getByText('6 yrs')).toBeInTheDocument();
    expect(within(row).getByText(`6' 1" · 223 lbs`)).toBeInTheDocument();
    expect(within(row).getByText('Active')).toBeInTheDocument();

    const offensiveLine = screen.getByRole('region', { name: 'Offensive Line' });
    expect(within(offensiveLine).getByText('Lane Johnson')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Special Teams' })).toBeInTheDocument();
  });

  it('shows a friendly error state when the roster request fails', async () => {
    mockEspn({ roster: new ApiError('ESPN is unavailable.', 502) });
    renderPage(<Roster />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/something went wrong/i);
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });
});
