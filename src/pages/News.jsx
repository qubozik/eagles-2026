import EmptyState from '../components/EmptyState';
import SectionHeading from '../components/SectionHeading';
import newsItems from '../data/news.json';
import { formatDateOnly } from '../lib/format';

const ITEMS = [...newsItems].sort((a, b) =>
  String(b.date).localeCompare(String(a.date)),
);

export default function News() {
  return (
    <div className="container page">
      <SectionHeading
        as="h1"
        title="Eagles News"
        subtitle="Curated links to Eagles coverage, newest first. Links open in a new tab."
      />

      {ITEMS.length === 0 ? (
        <EmptyState
          title="No news links yet"
          message="Add entries to src/data/news.json to populate this page."
        />
      ) : (
        <ul className="news-list">
          {ITEMS.map((item) => (
            <li key={`${item.date}-${item.url}`} className="news-card">
              <p className="news-card__meta">
                <span>{item.source}</span> ·{' '}
                <time dateTime={item.date}>{formatDateOnly(item.date)}</time>
              </p>
              <h2 className="news-card__headline">
                <a href={item.url} target="_blank" rel="noopener noreferrer">
                  {item.headline}
                  <span aria-hidden="true"> ↗</span>
                  <span className="visually-hidden"> (opens in a new tab)</span>
                </a>
              </h2>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
