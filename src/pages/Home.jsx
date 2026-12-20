import { useMemo } from 'react';
import { Link } from 'react-router';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import GameCard from '../components/GameCard';
import Loading from '../components/Loading';
import SectionHeading from '../components/SectionHeading';
import TeamLogo from '../components/TeamLogo';
import newsItems from '../data/news.json';
import { useEspnResource } from '../hooks/useEspnResource';
import { formatDateOnly, formatRecord } from '../lib/format';
import { getRecord, normalizeGames } from '../lib/transform';

const EAGLES_LOGO = 'https://a.espncdn.com/i/teamlogos/nfl/500/phi.png';

const HEADLINES = [...newsItems]
  .sort((a, b) => String(b.date).localeCompare(String(a.date)))
  .slice(0, 3);

export default function Home() {
  const { data, loading, error, refresh } = useEspnResource('schedule');
  const games = useMemo(() => (data ? normalizeGames(data) : []), [data]);
  const record = useMemo(() => getRecord(games), [games]);

  const lastGame = useMemo(() => {
    for (let index = games.length - 1; index >= 0; index -= 1) {
      if (games[index].status === 'final') return games[index];
    }
    return null;
  }, [games]);

  const nextGame = useMemo(
    () =>
      games.find(
        (game) => !['final', 'postponed', 'canceled'].includes(game.status),
      ) ?? null,
    [games],
  );

  const recordLabel = loading || error ? '—' : formatRecord(record);

  return (
    <div className="home">
      <section className="hero" aria-labelledby="home-title">
        <div className="container hero__inner">
          <div className="hero__brand">
            <div className="hero__logo">
              <TeamLogo
                logo={EAGLES_LOGO}
                abbreviation="PHI"
                name="Philadelphia Eagles"
                size={96}
              />
            </div>
            <div>
              <p className="hero__eyebrow">Philadelphia Eagles</p>
              <h1 id="home-title" className="hero__title">
                2026 Season Overview
              </h1>
              <p className="hero__record">
                <span className="hero__record-label">2026 record</span>{' '}
                <strong>{recordLabel}</strong>
              </p>
            </div>
          </div>

          <div className="hero__actions">
            <Link className="button button--light" to="/schedule">
              Full schedule
            </Link>
            <Link className="button button--outline-light" to="/stats">
              Team stats
            </Link>
          </div>
        </div>
      </section>

      <div className="container page">
        <section className="page-section" aria-labelledby="home-games-heading">
          <SectionHeading
            id="home-games-heading"
            title="This week's games"
            subtitle="The next matchup and the most recent final."
          />

          {loading ? <Loading label="Loading games…" /> : null}
          {error ? <ErrorState message={error.message} onRetry={refresh} /> : null}

          {!loading && !error ? (
            <div className="home-games-grid">
              <div>
                <h3 className="subheading">Next game</h3>
                {nextGame ? (
                  <GameCard game={nextGame} />
                ) : (
                  <EmptyState
                    title="No upcoming game"
                    message="The 2026 schedule is complete."
                  />
                )}
              </div>
              <div>
                <h3 className="subheading">Last game</h3>
                {lastGame ? (
                  <GameCard game={lastGame} />
                ) : (
                  <EmptyState
                    title="No completed games yet"
                    message="Check back after the first kickoff."
                  />
                )}
              </div>
            </div>
          ) : null}
        </section>

        <section className="page-section" aria-labelledby="home-news-heading">
          <SectionHeading
            id="home-news-heading"
            title="Latest headlines"
            subtitle="Curated Eagles links from around the web."
          />

          {HEADLINES.length === 0 ? (
            <EmptyState
              title="No headlines yet"
              message="Add links in src/data/news.json."
            />
          ) : (
            <ul className="headline-list">
              {HEADLINES.map((item) => (
                <li key={`${item.date}-${item.url}`} className="headline-list__item">
                  <p className="headline-list__meta">
                    {item.source} ·{' '}
                    <time dateTime={item.date}>{formatDateOnly(item.date)}</time>
                  </p>
                  <a
                    className="headline-list__link"
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {item.headline}
                    <span aria-hidden="true"> ↗</span>
                    <span className="visually-hidden"> (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          )}

          <p className="home-news-more">
            <Link className="text-link" to="/news">
              All news links
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
