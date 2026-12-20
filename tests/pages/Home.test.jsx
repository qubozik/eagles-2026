import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import Home from '../../src/pages/Home.jsx';
import newsItems from '../../src/data/news.json';
import { ApiError } from '../../src/lib/api';
import scheduleFixture from '../fixtures/schedule.json';
import { mockEspn, renderPage } from './testUtils.jsx';

vi.mock('../../src/lib/api', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, fetchEspn: vi.fn() };
});

const sortedNews = [...newsItems].sort((a, b) => b.date.localeCompare(a.date));

describe('Home page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows the record, next/last games, and the top three headlines', async () => {
    mockEspn({ schedule: scheduleFixture });
    renderPage(<Home />);

    expect(
      await screen.findByRole('heading', { level: 1, name: /2026 season overview/i }),
    ).toBeInTheDocument();
    expect(await screen.findByText('2-1')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /next game/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /last game/i })).toBeInTheDocument();

    expect(screen.getByText('Kansas City Chiefs')).toBeInTheDocument();
    expect(screen.getByText('Washington Commanders')).toBeInTheDocument();
    expect(screen.getByText('TBD')).toBeInTheDocument();

    await screen.findByText('Kansas City Chiefs');
    const hrefs = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
    sortedNews.slice(0, 3).forEach((item) => {
      expect(hrefs).toContain(item.url);
    });
    if (sortedNews[3]) {
      expect(hrefs).not.toContain(sortedNews[3].url);
    }
  });

  it('shows a friendly error state when the schedule request fails', async () => {
    mockEspn({
      schedule: new ApiError(
        "ESPN's data service isn't responding right now. Please try again shortly.",
        502,
      ),
    });
    renderPage(<Home />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/something went wrong/i);
    expect(alert).toHaveTextContent(/isn't responding right now/i);
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();

    const hrefs = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
    expect(hrefs).toContain(sortedNews[0].url);
  });
});
