import { useMemo } from 'react';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import Loading from '../components/Loading';
import SectionHeading from '../components/SectionHeading';
import StatusBadge from '../components/StatusBadge';
import injuryHistory from '../data/injury-history.json';
import { useEspnResource } from '../hooks/useEspnResource';
import { formatDateOnly } from '../lib/format';
import {
  getCurrentInjuryStatuses,
  normalizeInjuries,
} from '../lib/transform';

const HISTORY = [...injuryHistory].sort((a, b) =>
  String(b.date).localeCompare(String(a.date)),
);
const TOTAL_GAMES_MISSED = HISTORY.reduce(
  (sum, entry) => sum + (Number(entry.gamesMissed) || 0),
  0,
);

const STATUS_ORDER = [
  'Injured Reserve',
  'IR',
  'Out',
  'Doubtful',
  'Questionable',
  'Probable',
  'Day-To-Day',
];

function statusRank(status) {
  const index = STATUS_ORDER.findIndex(
    (value) => value.toLowerCase() === String(status).toLowerCase(),
  );
  return index === -1 ? STATUS_ORDER.length : index;
}

export default function Injuries() {
  const { data, loading, error, refresh } = useEspnResource('injuries');

  const liveInjuries = useMemo(() => {
    if (!data) return [];
    return normalizeInjuries(data).sort(
      (a, b) => statusRank(a.status) - statusRank(b.status) || a.name.localeCompare(b.name),
    );
  }, [data]);

  const historyCurrent = useMemo(
    () => getCurrentInjuryStatuses(HISTORY),
    [],
  );

  return (
    <div className="container page">
      <SectionHeading
        as="h1"
        title="Injury Report"
        subtitle="Current statuses from ESPN plus the manually maintained injury timeline."
      />

      <section className="page-section" aria-labelledby="current-injuries-heading">
        <SectionHeading
          id="current-injuries-heading"
          title="Current injury report"
          subtitle="Live statuses reported by ESPN."
        />

        {loading ? <Loading label="Loading injury report…" /> : null}

        {error ? (
          <div className="stack">
            <ErrorState message={error.message} onRetry={refresh} />
            {historyCurrent.length > 0 ? (
              <div className="fallback-panel">
                <h3 className="subheading">Latest from the injury log</h3>
                <p className="muted">
                  The live report could not be loaded. These are the most recent manual
                  entries.
                </p>
                <div className="table-wrap">
                  <table className="data-table data-table--compact">
                    <caption className="visually-hidden">
                      Latest injury status per player from the manual log
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Player</th>
                        <th scope="col">Status</th>
                        <th scope="col">Injury</th>
                        <th scope="col" className="num">Games missed (total)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {historyCurrent.map((item) => (
                        <tr key={item.player}>
                          <th scope="row">{item.player}</th>
                          <td>
                            <StatusBadge>{item.status}</StatusBadge>
                          </td>
                          <td>{item.injury}</td>
                          <td className="num">{item.totalGamesMissed}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {!loading && !error && liveInjuries.length === 0 ? (
          <EmptyState
            title="No current injuries listed"
            message="ESPN is not reporting any Eagles injuries right now."
          />
        ) : null}

        {!loading && !error && liveInjuries.length > 0 ? (
          <div className="table-wrap">
            <table className="data-table">
              <caption className="visually-hidden">
                Current Eagles injury statuses
              </caption>
              <thead>
                <tr>
                  <th scope="col">Player</th>
                  <th scope="col">Pos</th>
                  <th scope="col">Status</th>
                  <th scope="col">Injury</th>
                  <th scope="col">Detail</th>
                  <th scope="col">Updated</th>
                </tr>
              </thead>
              <tbody>
                {liveInjuries.map((injury, index) => (
                  <tr key={`${injury.athleteId || injury.name}-${index}`}>
                    <th scope="row">{injury.name}</th>
                    <td>{injury.position || '—'}</td>
                    <td>
                      <StatusBadge>{injury.status}</StatusBadge>
                    </td>
                    <td>{injury.type || '—'}</td>
                    <td>{injury.detail || '—'}</td>
                    <td>{formatDateOnly(injury.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      <section className="page-section" aria-labelledby="injury-history-heading">
        <SectionHeading
          id="injury-history-heading"
          title="Injury history timeline"
          subtitle="Manually maintained in src/data/injury-history.json, newest first."
        />

        {HISTORY.length === 0 ? (
          <EmptyState
            title="No injury history yet"
            message="Add entries to src/data/injury-history.json."
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <caption className="visually-hidden">
                  Eagles injury history timeline
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Player</th>
                    <th scope="col">Injury</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="num">Games missed</th>
                    <th scope="col">Note</th>
                    <th scope="col">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {HISTORY.map((entry, index) => (
                    <tr key={`${entry.date}-${entry.player}-${index}`}>
                      <td>
                        <time dateTime={entry.date}>{formatDateOnly(entry.date)}</time>
                      </td>
                      <td>{entry.player}</td>
                      <td>{entry.injury}</td>
                      <td>
                        <StatusBadge>{entry.status}</StatusBadge>
                      </td>
                      <td className="num">{entry.gamesMissed}</td>
                      <td>{entry.note || '—'}</td>
                      <td>
                        {entry.sourceUrl ? (
                          <a
                            href={entry.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Source
                            <span className="visually-hidden">
                              {' '}
                              (opens in a new tab)
                            </span>
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="injury-total">
              Total games missed logged: <strong>{TOTAL_GAMES_MISSED}</strong>
            </p>
          </>
        )}
      </section>
    </div>
  );
}
