import { useMemo } from 'react';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import GameCard from '../components/GameCard';
import Loading from '../components/Loading';
import SectionHeading from '../components/SectionHeading';
import { useEspnResource } from '../hooks/useEspnResource';
import { formatRecord } from '../lib/format';
import { getByeWeeks, getRecord, normalizeGames } from '../lib/transform';

function groupByWeek(games) {
  const groups = new Map();

  for (const game of games) {
    const key = game.week == null ? 'tbd' : game.week;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(game);
  }

  return [...groups.entries()]
    .map(([week, weekGames]) => ({
      week: week === 'tbd' ? null : Number(week),
      games: weekGames,
    }))
    .sort((a, b) => {
      if (a.week == null) return 1;
      if (b.week == null) return -1;
      return a.week - b.week;
    });
}

function WeekBlock({ week, games, postseason = false }) {
  let title = 'Week TBD';
  if (week != null) title = postseason ? `Postseason Week ${week}` : `Week ${week}`;

  return (
    <div className="week-block">
      <h3 className="week-block__title">{title}</h3>
      {games.length > 0 ? (
        games.map((game) => <GameCard key={game.id} game={game} />)
      ) : (
        <p className="bye-card">Bye week — no game scheduled.</p>
      )}
    </div>
  );
}

export default function Schedule() {
  const { data, loading, error, refresh } = useEspnResource('schedule');
  const games = useMemo(() => (data ? normalizeGames(data) : []), [data]);
  const regularGames = useMemo(
    () => games.filter((game) => game.seasonType === 'regular'),
    [games],
  );
  const postseasonGames = useMemo(
    () => games.filter((game) => game.seasonType === 'postseason'),
    [games],
  );

  const regularBlocks = useMemo(() => {
    const grouped = new Map(
      groupByWeek(regularGames).map((block) => [block.week, block.games]),
    );
    const blocks = [];

    for (const [week, weekGames] of grouped) {
      if (week != null) blocks.push({ week, games: weekGames });
    }

    for (const week of getByeWeeks(regularGames)) {
      blocks.push({ week, games: [] });
    }

    const tbd = grouped.get(null);
    if (tbd) blocks.push({ week: null, games: tbd });

    return blocks.sort((a, b) => {
      if (a.week == null) return 1;
      if (b.week == null) return -1;
      return a.week - b.week;
    });
  }, [regularGames]);

  const postseasonBlocks = useMemo(() => groupByWeek(postseasonGames), [postseasonGames]);
  const record = useMemo(() => getRecord(regularGames), [regularGames]);

  const subtitle =
    loading || error
      ? 'Every Eagles game of the 2026 season, grouped by week.'
      : `Every Eagles game of the 2026 season, grouped by week. Regular-season record: ${formatRecord(record)}.`;

  return (
    <div className="container page">
      <SectionHeading as="h1" title="2026 Schedule & Results" subtitle={subtitle} />

      {loading ? <Loading label="Loading schedule…" /> : null}
      {error ? <ErrorState message={error.message} onRetry={refresh} /> : null}

      {!loading && !error && games.length === 0 ? (
        <EmptyState
          title="No games found"
          message="ESPN has not published the 2026 Eagles schedule yet."
        />
      ) : null}

      {!loading && !error && games.length > 0 ? (
        <>
          <div className="weeks-grid">
            {regularBlocks.map((block) => (
              <WeekBlock key={block.week ?? 'tbd'} week={block.week} games={block.games} />
            ))}
          </div>

          {postseasonBlocks.length > 0 ? (
            <section
              className="playoff-section"
              aria-labelledby="schedule-postseason-heading"
            >
              <SectionHeading
                id="schedule-postseason-heading"
                title="Postseason"
                subtitle="Games appear here automatically once ESPN publishes them."
              />
              <div className="weeks-grid">
                {postseasonBlocks.map((block) => (
                  <WeekBlock
                    key={`post-${block.week ?? 'tbd'}`}
                    week={block.week}
                    games={block.games}
                    postseason
                  />
                ))}
              </div>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
