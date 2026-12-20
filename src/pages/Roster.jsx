import { useMemo } from 'react';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import Loading from '../components/Loading';
import SectionHeading from '../components/SectionHeading';
import StatusBadge from '../components/StatusBadge';
import { useEspnResource } from '../hooks/useEspnResource';
import {
  formatExperience,
  formatHeight,
  formatWeight,
} from '../lib/format';
import { normalizeRoster } from '../lib/transform';

const POSITION_GROUPS = [
  { key: 'QB', label: 'Quarterbacks', positions: ['QB'] },
  { key: 'RB', label: 'Running Backs', positions: ['RB', 'FB', 'HB'] },
  { key: 'WR', label: 'Wide Receivers', positions: ['WR'] },
  { key: 'TE', label: 'Tight Ends', positions: ['TE'] },
  {
    key: 'OL',
    label: 'Offensive Line',
    positions: ['OT', 'OG', 'C', 'G', 'T', 'OL', 'OC'],
  },
  {
    key: 'DL',
    label: 'Defensive Line',
    positions: ['DE', 'DT', 'NT', 'DL', 'EDGE'],
  },
  {
    key: 'LB',
    label: 'Linebackers',
    positions: ['LB', 'OLB', 'ILB', 'MLB'],
  },
  { key: 'CB', label: 'Cornerbacks', positions: ['CB', 'DB', 'NB'] },
  { key: 'S', label: 'Safeties', positions: ['S', 'FS', 'SS'] },
  {
    key: 'ST',
    label: 'Special Teams',
    positions: ['K', 'P', 'LS', 'PK', 'PN'],
  },
];

const OTHER_GROUP = { key: 'OTHER', label: 'Other', positions: [] };
const GROUP_ORDER = [...POSITION_GROUPS, OTHER_GROUP].map((group) => group.key);

function groupForPosition(position) {
  const normalized = String(position || '').toUpperCase();
  return (
    POSITION_GROUPS.find((group) => group.positions.includes(normalized)) ||
    OTHER_GROUP
  );
}

function compareJersey(a, b) {
  const numberA = Number(a.jersey);
  const numberB = Number(b.jersey);
  const validA = a.jersey !== '' && Number.isFinite(numberA);
  const validB = b.jersey !== '' && Number.isFinite(numberB);

  if (validA && validB && numberA !== numberB) return numberA - numberB;
  if (validA !== validB) return validA ? -1 : 1;
  return a.name.localeCompare(b.name);
}

export default function Roster() {
  const { data, loading, error, refresh } = useEspnResource('roster');
  const players = useMemo(() => (data ? normalizeRoster(data) : []), [data]);

  const grouped = useMemo(() => {
    const groups = new Map();

    for (const player of players) {
      const group = groupForPosition(player.position);
      if (!groups.has(group.key)) groups.set(group.key, { group, players: [] });
      groups.get(group.key).players.push(player);
    }

    return [...groups.values()]
      .sort(
        (a, b) => GROUP_ORDER.indexOf(a.group.key) - GROUP_ORDER.indexOf(b.group.key),
      )
      .map((entry) => ({
        ...entry,
        players: [...entry.players].sort(compareJersey),
      }));
  }, [players]);

  return (
    <div className="container page">
      <SectionHeading
        as="h1"
        title="2026 Roster"
        subtitle="Eagles players grouped by position."
      />

      {loading ? <Loading label="Loading roster…" /> : null}
      {error ? <ErrorState message={error.message} onRetry={refresh} /> : null}

      {!loading && !error && players.length === 0 ? (
        <EmptyState
          title="No roster available"
          message="ESPN has not published the Eagles roster yet."
        />
      ) : null}

      {!loading && !error && players.length > 0
        ? grouped.map(({ group, players: groupPlayers }) => (
            <section
              key={group.key}
              className="roster-group"
              aria-labelledby={`roster-${group.key}`}
            >
              <h2 id={`roster-${group.key}`} className="roster-group__title">
                {group.label}
              </h2>
              <div className="table-wrap">
                <table className="data-table">
                  <caption className="visually-hidden">
                    {group.label} on the 2026 Eagles roster
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col" className="num">#</th>
                      <th scope="col">Player</th>
                      <th scope="col">Pos</th>
                      <th scope="col" className="num">Age</th>
                      <th scope="col">Exp</th>
                      <th scope="col">Ht / Wt</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groupPlayers.map((player) => {
                      const hasMeasurement =
                        player.height != null || player.weight != null;
                      const measurement = hasMeasurement
                        ? `${formatHeight(player.height)} · ${formatWeight(player.weight)}`
                        : '—';

                      return (
                        <tr key={player.id}>
                          <td className="num">{player.jersey || '—'}</td>
                          <th scope="row">{player.name}</th>
                          <td>{player.position || '—'}</td>
                          <td className="num">{player.age ?? '—'}</td>
                          <td>{formatExperience(player.experience)}</td>
                          <td>{measurement}</td>
                          <td>
                            <StatusBadge>{player.status}</StatusBadge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ))
        : null}
    </div>
  );
}
