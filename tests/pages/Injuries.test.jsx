import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import Injuries from '../../src/pages/Injuries.jsx';
import { ApiError } from '../../src/lib/api';
import { formatDateOnly } from '../../src/lib/format';
import injuriesFixture from '../fixtures/injuries.json';
import injuryHistory from '../../src/data/injury-history.json';
import { mockEspn, renderPage } from './testUtils.jsx';

vi.mock('../../src/lib/api', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, fetchEspn: vi.fn() };
});

const sortedHistory = [...injuryHistory].sort((a, b) => b.date.localeCompare(a.date));
const totalGamesMissed = sortedHistory.reduce((sum, entry) => sum + entry.gamesMissed, 0);

describe('Injuries page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows live statuses and the manual history timeline newest first', async () => {
    mockEspn({ injuries: injuriesFixture });
    renderPage(<Injuries />);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Injury Report' }),
    ).toBeInTheDocument();

    const live = screen.getByRole('region', { name: 'Current injury report' });
    expect(await within(live).findByText('Dallas Goedert')).toBeInTheDocument();
    expect(within(live).getByText('Knee - sidelined')).toBeInTheDocument();
    expect(within(live).getByText('Out')).toBeInTheDocument();
    expect(within(live).getByText('A.J. Brown')).toBeInTheDocument();
    expect(within(live).getByText('Questionable')).toBeInTheDocument();

    const timeline = screen.getByRole('region', { name: 'Injury history timeline' });
    const rows = within(timeline).getAllByRole('row');
    expect(rows).toHaveLength(sortedHistory.length + 1);
    expect(rows[1]).toHaveTextContent(sortedHistory[0].player);
    expect(rows[1]).toHaveTextContent(formatDateOnly(sortedHistory[0].date));
    expect(rows[2]).toHaveTextContent(sortedHistory[1].player);
    expect(within(timeline).getAllByRole('link').length).toBeGreaterThan(0);

    expect(screen.getByText(/Total games missed logged:/)).toHaveTextContent(
      String(totalGamesMissed),
    );
  });

  it('falls back to the manual log when the live report fails', async () => {
    mockEspn({ injuries: new ApiError('ESPN is unavailable.', 502) });
    renderPage(<Injuries />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/something went wrong/i);
    const fallbackHeading = screen.getByText('Latest from the injury log');
    expect(fallbackHeading).toBeInTheDocument();
    const fallbackPanel = fallbackHeading.closest('.fallback-panel');
    expect(fallbackPanel).not.toBeNull();
    expect(within(fallbackPanel).getByText(sortedHistory[0].player)).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Injury history timeline' }),
    ).toBeInTheDocument();
  });
});
