import { formatGameDate } from '../lib/format';
import StatusBadge from './StatusBadge';
import TeamLogo from './TeamLogo';

function TeamRow({ team, score }) {
  const scoreLabel = score == null ? 'Score not available' : `Score ${score}`;

  return (
    <div className="game-card__team">
      <TeamLogo
        logo={team.logo}
        abbreviation={team.abbreviation}
        name={team.name}
        size={36}
      />
      <span className="game-card__team-name">
        <span className="game-card__team-full">{team.name}</span>
        <span className="game-card__team-abbr">{team.abbreviation}</span>
      </span>
      <span className="game-card__score" aria-label={scoreLabel}>
        {score ?? '—'}
      </span>
    </div>
  );
}

export default function GameCard({ game }) {
  return (
    <article
      className={`game-card game-card--${game.status}`}
      aria-label={`${game.away.name} at ${game.home.name}`}
    >
      <div className="game-card__meta">
        <time className="game-card__date" dateTime={game.date || undefined}>
          {formatGameDate(game.date)}
        </time>
        {game.broadcast ? (
          <span className="game-card__tv">TV: {game.broadcast}</span>
        ) : null}
        {game.result ? <StatusBadge>{game.result}</StatusBadge> : null}
        {game.status === 'final' && !game.result ? (
          <StatusBadge tone="neutral">Final</StatusBadge>
        ) : null}
        {game.status === 'in-progress' ? (
          <StatusBadge tone="live">Live</StatusBadge>
        ) : null}
        {game.status === 'postponed' ? (
          <StatusBadge tone="warning">Postponed</StatusBadge>
        ) : null}
        {game.status === 'canceled' ? (
          <StatusBadge tone="neutral">Canceled</StatusBadge>
        ) : null}
      </div>

      <div className="game-card__teams">
        <TeamRow team={game.away} score={game.awayScore} />
        <TeamRow team={game.home} score={game.homeScore} />
      </div>
    </article>
  );
}
