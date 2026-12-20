import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import News from '../../src/pages/News.jsx';
import newsItems from '../../src/data/news.json';
import { renderPage } from './testUtils.jsx';

const sortedNews = [...newsItems].sort((a, b) => b.date.localeCompare(a.date));

describe('News page', () => {
  it('renders only curated links, newest first, opening in a new tab', () => {
    renderPage(<News />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Eagles News' }),
    ).toBeInTheDocument();

    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(sortedNews.length);

    links.forEach((link, index) => {
      expect(link).toHaveAttribute('href', sortedNews[index].url);
      expect(link).toHaveAttribute('target', '_blank');
      expect(link.getAttribute('rel')).toContain('noopener');
      expect(link.getAttribute('rel')).toContain('noreferrer');
      expect(link.textContent).toContain(sortedNews[index].headline);
    });

    expect(screen.getAllByText(sortedNews[0].source)).toHaveLength(sortedNews.length);
    expect(screen.getByText('Dec 18, 2026')).toBeInTheDocument();
  });
});
