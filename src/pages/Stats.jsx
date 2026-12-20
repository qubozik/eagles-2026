import { useMemo } from 'react';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import Loading from '../components/Loading';
import SectionHeading from '../components/SectionHeading';
import TeamLogo from '../components/TeamLogo';
import { useEspnResource } from '../hooks/useEspnResource';
import { formatRecord, formatWinPct } from '../lib/format';
import {
  getRecord,
  normalizeGames,
  normalizeLeaders,
  normalizeStandings,
  normalizeTeamStats,
} from '../lib/transform';

const NFC_EAST = new Set(['PHI', 'DAL', 'NYG', 'WSH', 'WAS']);

function formatStatValue(value, digits = 0) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US', { maximumFractionDigits: digits });
}

export default function Stats() {
  const scheduleQuery = useEspnResource('schedule');
  const statsQuery = useEspnResource('teamStats');
  const leadersQuery = useEspnResource('leaders');
  const standingsQuery = useEspnResource('standings');

  const games = useMemo(
    () => (scheduleQuery.data ? normalizeGames(scheduleQuery.data) : []),
    [scheduleQuery.data],
  );
  const record = useMemo(() => getRecord(games), [games]);

  const teamStats = useMemo(
    () => (statsQuery.data ? normalizeTeamStats(statsQuery.data) : null),
    [statsQuery.data],
  );

  const leaders = useMemo(() => {
    if (!leadersQuery.data) return [];
    const counts = new Map();
    return normalizeLeaders(leadersQuery.data).filter((leader) => {
      const count = counts.get(leader.category) || 0;
      if (count >= 3) return false;
      counts.set(leader.category, count + 1);
      return true;
    });
  }, [leadersQuery.data]);

  const standings = useMemo(() => {
    if (!standingsQuery.data) return [];
    return normalizeStandings(standingsQuery.data)
      .filter((row) => NFC_EAST.has(row.abbreviation))
      .sort(
        (a, b) =>
          b.winPct - a.winPct ||
          b.wins - a.wins ||
          a.abbreviation.localeCompare(b.abbreviation),
      );
  }, [standingsQuery.data]);

  const statCards = teamStats
    ? [
        { label: 'Points for', value: teamStats.pointsFor, digits: 0 },
        { label: 'Points against', value: teamStats.pointsAgainst, digits: 0 },
        { label: 'Total yards', value: teamStats.totalYards, digits: 0 },
        { label: 'Passing yards', value: teamStats.passingYards, digits: 0 },
        { label: 'Rushing yards', value: teamStats.rushingYards, digits: 0 },
        { label: 'Yards allowed', value: teamStats.yardsAllowed, digits: 0 },
        { label: 'Sacks', value: teamStats.sacks, digits: 1 },
        { label: 'Takeaways', value: teamStats.takeaways, digits: 0 },
      ].filter((card) => card.value != null)
    : [];

  const recordLabel =
    scheduleQuery.loading || scheduleQuery.error ? '—' : formatRecord(record);

  return (
    <div className="container page">
      <SectionHeading
        as="h1"
        title="2026 Team Stats"
        subtitle="Record, team numbers, stat leaders and the NFC East race."
      />

      <section className="page-section" aria-labelledby="stats-record-heading">
        <SectionHeading id="stats-record-heading" title="Season record" />
        {scheduleQuery.loading ? <Loading label="Loading record…" /> : null}
        {scheduleQuery.error ? (
          <ErrorState
            message={scheduleQuery.error.message}
            onRetry={scheduleQuery.refresh}
          />
        ) : null}
        {!scheduleQuery.loading && !scheduleQuery.error ? (
          <div className="record-card">
            <p className="record-card__value">{recordLabel}</p>
            <p className="record-card__label">Regular season</p>
          </div>
        ) : null}
      </section>

      <section className="page-section" aria-labelledby="stats-team-heading">
        <SectionHeading id="stats-team-heading" title="Team stats" />
        {statsQuery.loading ? <Loading label="Loading team stats…" /> : null}
        {statsQuery.error ? (
          <ErrorState message={statsQuery.error.message} onRetry={statsQuery.refresh} />
        ) : null}
        {!statsQuery.loading && !statsQuery.error && statCards.length === 0 ? (
          <EmptyState
            title="No team stats available"
            message="ESPN has not published Eagles team stats for 2026 yet."
          />
        ) : null}
        {!statsQuery.loading && !statsQuery.error && statCards.length > 0 ? (
          <div className="stat-grid">
            {statCards.map((card) => (
              <div key={card.label} className="stat-tile">
                <p className="stat-tile__label">{card.label}</p>
                <p className="stat-tile__value">
                  {formatStatValue(card.value, card.digits)}
                </p>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      <section className="page-section" aria-labelledby="stats-leaders-heading">
        <SectionHeading id="stats-leaders-heading" title="Stat leaders" />
        {leadersQuery.loading ? <Loading label="Loading stat leaders…" /> : null}
        {leadersQuery.error ? (
          <ErrorState
            message={leadersQuery.error.message}
            onRetry={leadersQuery.refresh}
          />
        ) : null}
        {!leadersQuery.loading && !leadersQuery.error && leaders.length === 0 ? (
          <EmptyState
            title="No stat leaders available"
            message="ESPN has not published Eagles stat leaders yet."
          />
        ) : null}
        {!leadersQuery.loading && !leadersQuery.error && leaders.length > 0 ? (
          <div className="table-wrap">
            <table className="data-table">
              <caption className="visually-hidden">
                Eagles statistical leaders in 2026
              </caption>
              <thead>
                <tr>
                  <th scope="col">Category</th>
                  <th scope="col">Player</th>
                  <th scope="col" className="num">Value</th>
                </tr>
              </thead>
              <tbody>
                {leaders.map((leader, index) => (
                  <tr key={`${leader.category}-${leader.rank}-${leader.name}-${index}`}>
                    <td>{leader.category}</td>
                    <td>
                      <span className="leader-rank">{leader.rank}.</span>{' '}
                      <span>{leader.name}</span>
                    </td>
                    <td className="num">{leader.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      <section className="page-section" aria-labelledby="stats-standings-heading">
        <SectionHeading id="stats-standings-heading" title="NFC East standings" />
        {standingsQuery.loading ? <Loading label="Loading standings…" /> : null}
        {standingsQuery.error ? (
          <ErrorState
            message={standingsQuery.error.message}
            onRetry={standingsQuery.refresh}
          />
        ) : null}
        {!standingsQuery.loading && !standingsQuery.error && standings.length === 0 ? (
          <EmptyState
            title="Standings unavailable"
            message="ESPN has not published NFC East standings yet."
          />
        ) : null}
        {!standingsQuery.loading && !standingsQuery.error && standings.length > 0 ? (
          <div className="table-wrap">
            <table className="data-table data-table--compact">
              <caption className="visually-hidden">NFC East standings</caption>
              <thead>
                <tr>
                  <th scope="col">Team</th>
                  <th scope="col" className="num">W</th>
                  <th scope="col" className="num">L</th>
                  <th scope="col" className="num">T</th>
                  <th scope="col" className="num">PCT</th>
                </tr>
              </thead>
              <tbody>
                {standings.map((row) => (
                  <tr
                    key={row.teamId || row.abbreviation}
                    className={
                      row.abbreviation === 'PHI' ? 'standings-row--eagles' : undefined
                    }
                  >
                    <th scope="row">
                      <span className="team-cell">
                        <TeamLogo
                          logo={row.logo}
                          abbreviation={row.abbreviation}
                          name={row.abbreviation}
                          size={26}
                        />
                        {row.abbreviation}
                      </span>
                    </th>
                    <td className="num">{row.wins}</td>
                    <td className="num">{row.losses}</td>
                    <td className="num">{row.ties}</td>
                    <td className="num">{formatWinPct(row.winPct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </div>
  );
}
