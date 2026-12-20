import { describe, expect, it } from 'vitest';
import {
  getByeWeeks,
  getCurrentInjuryStatuses,
  getRecord,
  normalizeGames,
  normalizeInjuries,
  normalizeLeaders,
  normalizeNews,
  normalizeRoster,
  normalizeStandings,
  normalizeTeamStats,
} from '../../src/lib/transform';
import scheduleFixture from '../fixtures/schedule.json';
import standingsFixture from '../fixtures/standings.json';
import rosterFixture from '../fixtures/roster.json';
import injuriesFixture from '../fixtures/injuries.json';
import newsFixture from '../fixtures/news.json';
import teamStatsFixture from '../fixtures/teamStats.json';
import leadersFixture from '../fixtures/leaders.json';

describe('normalizeGames', () => {
  const games = normalizeGames(scheduleFixture);

  it('normalizes the schedule fixture in chronological order', () => {
    expect(games).toHaveLength(5);
    expect(games.map((game) => game.week)).toEqual([1, 2, 4, 5, 1]);
    expect(games.map((game) => game.seasonType)).toEqual([
      'regular',
      'regular',
      'regular',
      'regular',
      'postseason',
    ]);

    expect(games[0]).toMatchObject({
      id: '401900001',
      status: 'final',
      result: 'W',
      homeScore: 17,
      awayScore: 24,
      broadcast: 'FOX',
      date: '2026-09-13T17:00Z',
      home: { id: '6', abbreviation: 'DAL', name: 'Dallas Cowboys' },
      away: { id: '21', abbreviation: 'PHI', name: 'Philadelphia Eagles' },
    });
    expect(games[0].home.logo).toContain('/dal.png');
    expect(games[0].away.logo).toContain('/phi.png');

    expect(games[1]).toMatchObject({ status: 'final', result: 'L', homeScore: 10, awayScore: 20 });
    expect(games[2]).toMatchObject({ status: 'final', result: 'W', homeScore: 31, awayScore: 21 });
  });

  it('treats flex-scheduled kickoffs as TBD and hides scores for scheduled games', () => {
    const tbd = games.find((game) => game.id === '401900004');
    expect(tbd).toMatchObject({
      week: 5,
      seasonType: 'regular',
      date: null,
      status: 'scheduled',
      homeScore: null,
      awayScore: null,
      result: null,
      broadcast: 'NBC',
    });
  });

  it('recognizes postseason games', () => {
    const postseason = games.find((game) => game.id === '401900005');
    expect(postseason).toMatchObject({
      seasonType: 'postseason',
      week: 1,
      status: 'scheduled',
      result: null,
    });
    expect(postseason.home.abbreviation).toBe('TB');
  });

  it('handles ties and in-progress games', () => {
    const tieEvent = structuredClone(scheduleFixture.events[0]);
    tieEvent.id = 'tie-game';
    tieEvent.competitions[0].competitors[0].score = { value: 20, displayValue: '20' };
    tieEvent.competitions[0].competitors[1].score = { value: 20, displayValue: '20' };

    const liveEvent = structuredClone(scheduleFixture.events[0]);
    liveEvent.id = 'live-game';
    liveEvent.competitions[0].status = {
      period: 2,
      type: { name: 'STATUS_IN_PROGRESS', state: 'in', completed: false },
    };
    liveEvent.competitions[0].competitors[0].score = { value: 7, displayValue: '7' };
    liveEvent.competitions[0].competitors[1].score = { value: 3, displayValue: '3' };

    const normalized = normalizeGames({ events: [tieEvent, liveEvent] });
    const tie = normalized.find((game) => game.id === 'tie-game');
    const live = normalized.find((game) => game.id === 'live-game');

    expect(tie).toMatchObject({ status: 'final', result: 'T', homeScore: 20, awayScore: 20 });
    expect(live).toMatchObject({ status: 'in-progress', result: null, homeScore: 7, awayScore: 3 });
  });

  it('maps postponed and canceled statuses without scores', () => {
    const postponedEvent = structuredClone(scheduleFixture.events[0]);
    postponedEvent.id = 'postponed-game';
    postponedEvent.competitions[0].status = {
      period: 0,
      type: { name: 'STATUS_POSTPONED', state: 'post', completed: false },
    };
    postponedEvent.competitions[0].competitors[0].score = { value: 10, displayValue: '10' };
    postponedEvent.competitions[0].competitors[1].score = { value: 7, displayValue: '7' };

    const canceledEvent = structuredClone(scheduleFixture.events[0]);
    canceledEvent.id = 'canceled-game';
    canceledEvent.competitions[0].status = {
      period: 0,
      type: { name: 'STATUS_CANCELED', state: 'post', completed: false },
    };
    canceledEvent.competitions[0].competitors[0].score = { value: 14, displayValue: '14' };
    canceledEvent.competitions[0].competitors[1].score = { value: 0, displayValue: '0' };

    const normalized = normalizeGames({ events: [postponedEvent, canceledEvent] });
    const postponed = normalized.find((game) => game.id === 'postponed-game');
    const canceled = normalized.find((game) => game.id === 'canceled-game');

    expect(postponed).toMatchObject({
      status: 'postponed',
      result: null,
      homeScore: null,
      awayScore: null,
    });
    expect(canceled).toMatchObject({
      status: 'canceled',
      result: null,
      homeScore: null,
      awayScore: null,
    });
  });

  it('drops events that do not involve the Eagles', () => {
    const otherEvent = structuredClone(scheduleFixture.events[0]);
    otherEvent.id = 'other-game';
    otherEvent.competitions[0].competitors[0].team.id = '12';
    otherEvent.competitions[0].competitors[0].team.abbreviation = 'KC';
    otherEvent.competitions[0].competitors[1].team.id = '2';
    otherEvent.competitions[0].competitors[1].team.abbreviation = 'BUF';

    expect(normalizeGames({ events: [otherEvent] })).toEqual([]);
  });
});

describe('getRecord', () => {
  const games = normalizeGames(scheduleFixture);

  it('counts regular-season W/L/T results only by default', () => {
    expect(getRecord(games)).toEqual({ wins: 2, losses: 1, ties: 0 });
  });

  it('can include postseason results', () => {
    const withPostseasonWin = [
      { status: 'final', result: 'W', seasonType: 'postseason' },
      { status: 'final', result: 'W', seasonType: 'regular' },
      { status: 'scheduled', result: null, seasonType: 'regular' },
    ];
    expect(getRecord(withPostseasonWin, { includePostseason: true })).toEqual({
      wins: 2,
      losses: 0,
      ties: 0,
    });
  });
});

describe('getByeWeeks', () => {
  it('finds the missing regular-season week', () => {
    const games = normalizeGames(scheduleFixture);
    expect(getByeWeeks(games)).toEqual([3]);
  });

  it('returns no byes when there are no regular-season games', () => {
    expect(getByeWeeks([])).toEqual([]);
  });
});

describe('normalizeStandings', () => {
  it('flattens nested site standings with inline team objects', () => {
    const rows = normalizeStandings(standingsFixture);
    expect(rows).toHaveLength(4);
    expect(rows[0]).toMatchObject({
      teamId: '21',
      abbreviation: 'PHI',
      wins: 10,
      losses: 4,
      ties: 0,
      winPct: 0.714,
    });
    expect(rows[0].logo).toContain('/phi.png');
  });

  it('handles core standings entries that reference teams by URL', () => {
    const rows = normalizeStandings({
      groups: [
        {
          standings: {
            entries: [
              {
                team: 'http://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/2026/types/2/teams/21?lang=en',
                stats: [
                  { name: 'wins', value: 10 },
                  { name: 'losses', value: 4 },
                  { name: 'ties', value: 0 },
                ],
              },
            ],
          },
        },
      ],
    });

    expect(rows).toEqual([
      {
        teamId: '21',
        abbreviation: 'PHI',
        logo: 'https://a.espncdn.com/i/teamlogos/nfl/500/phi.png',
        wins: 10,
        losses: 4,
        ties: 0,
        winPct: 0.714,
      },
    ]);
  });

  it('counts ties as half a win in the fallback win percentage', () => {
    const rows = normalizeStandings({
      groups: [
        {
          standings: {
            entries: [
              {
                team: { id: '21', abbreviation: 'PHI' },
                stats: [
                  { name: 'wins', value: 8 },
                  { name: 'losses', value: 3 },
                  { name: 'ties', value: 1 },
                ],
              },
            ],
          },
        },
      ],
    });

    expect(rows[0]).toMatchObject({
      wins: 8,
      losses: 3,
      ties: 1,
      winPct: 0.708,
    });
  });
});

describe('normalizeRoster', () => {
  it('normalizes the roster fixture', () => {
    const players = normalizeRoster(rosterFixture);
    expect(players).toHaveLength(9);
    expect(players.find((player) => player.name === 'Jalen Hurts')).toEqual({
      id: '4040715',
      name: 'Jalen Hurts',
      position: 'QB',
      jersey: '1',
      height: 73,
      weight: 223,
      age: 28,
      experience: 6,
      status: 'Active',
    });
  });

  it('supports athletes grouped under position headers', () => {
    const players = normalizeRoster({
      athletes: [
        {
          position: { abbreviation: 'QB' },
          items: [
            {
              id: 'x1',
              fullName: 'Test Quarterback',
              jersey: '7',
              experience: { years: 0 },
            },
          ],
        },
      ],
    });

    expect(players).toEqual([
      {
        id: 'x1',
        name: 'Test Quarterback',
        position: 'QB',
        jersey: '7',
        height: null,
        weight: null,
        age: null,
        experience: 0,
        status: 'Active',
      },
    ]);
  });
});

describe('normalizeInjuries', () => {
  it('keeps only Eagles injuries and maps status/type/detail', () => {
    const injuries = normalizeInjuries(injuriesFixture);
    expect(injuries).toHaveLength(2);
    expect(injuries.find((injury) => injury.name === 'Dallas Goedert')).toEqual({
      athleteId: '4040774',
      name: 'Dallas Goedert',
      position: 'TE',
      status: 'Out',
      type: 'Knee',
      detail: 'Knee - sidelined',
      updatedAt: '2026-12-18T17:30Z',
    });
    expect(injuries.some((injury) => injury.name === 'Dak Prescott')).toBe(false);
  });

  it('handles a flat team-filtered injuries list', () => {
    const injuries = normalizeInjuries({
      injuries: [
        {
          athlete: { id: '1', displayName: 'Player One', position: { abbreviation: 'WR' } },
          status: 'Questionable',
          details: { type: 'Ankle', location: 'Ankle' },
          updated: '2026-12-01T12:00Z',
        },
      ],
    });

    expect(injuries[0]).toMatchObject({
      athleteId: '1',
      name: 'Player One',
      position: 'WR',
      status: 'Questionable',
      type: 'Ankle',
      detail: 'Ankle',
    });
  });
});

describe('normalizeNews', () => {
  it('sorts newest first and drops items without a link', () => {
    const items = normalizeNews(newsFixture);
    expect(items).toHaveLength(2);
    expect(items[0]).toEqual({
      headline: 'Week 15 injury report: Brown questionable',
      description: 'The Eagles listed A.J. Brown as questionable for Sunday.',
      published: '2026-12-18T18:00Z',
      source: 'ESPN',
      link: 'https://www.espn.com/nfl/story/_/id/2/injury-report',
    });
    expect(items[1].headline).toMatch(/clinch playoff berth/i);
  });
});

describe('normalizeTeamStats', () => {
  it('extracts team totals and computes total yards when absent', () => {
    expect(normalizeTeamStats(teamStatsFixture)).toEqual({
      wins: 10,
      losses: 4,
      ties: 0,
      pointsFor: 362,
      pointsAgainst: 301,
      totalYards: 5170,
      passingYards: 3350,
      rushingYards: 1820,
      yardsAllowed: 3020,
      sacks: 39,
      takeaways: 22,
    });
  });
});

describe('normalizeLeaders', () => {
  it('flattens categories and keeps leader display values', () => {
    const leaders = normalizeLeaders(leadersFixture);
    expect(leaders).toHaveLength(5);
    expect(leaders[0]).toEqual({
      category: 'Passing',
      name: 'Jalen Hurts',
      value: '3,210 YDS',
      rank: 1,
    });
    expect(leaders.map((leader) => leader.category)).toEqual([
      'Passing',
      'Rushing',
      'Receiving',
      'Receiving',
      'Sacks',
    ]);
    expect(leaders[3]).toMatchObject({ name: 'DeVonta Smith', rank: 2 });
  });

  it('skips leaders whose athlete reference has no name', () => {
    const leaders = normalizeLeaders({
      categories: [
        {
          name: 'passingLeader',
          leaders: [
            {
              rank: 1,
              value: 1234,
              displayValue: '1,234',
              athlete: { $ref: 'http://example.test/athletes/1' },
            },
          ],
        },
      ],
    });
    expect(leaders).toEqual([]);
  });
});

describe('getCurrentInjuryStatuses', () => {
  it('returns the latest status per player with total games missed', () => {
    const current = getCurrentInjuryStatuses([
      {
        date: '2026-12-14',
        player: 'A.J. Brown',
        injury: 'Hamstring',
        status: 'Questionable',
        gamesMissed: 0,
      },
      {
        date: '2026-12-07',
        player: 'Dallas Goedert',
        injury: 'Knee',
        status: 'Out',
        gamesMissed: 2,
      },
      {
        date: '2026-11-30',
        player: 'A.J. Brown',
        injury: 'Hamstring',
        status: 'Out',
        gamesMissed: 1,
      },
    ]);

    expect(current).toHaveLength(2);
    expect(current[0]).toMatchObject({
      player: 'A.J. Brown',
      status: 'Questionable',
      injury: 'Hamstring',
      date: '2026-12-14',
      gamesMissed: 0,
      totalGamesMissed: 1,
    });
    expect(current[1]).toMatchObject({
      player: 'Dallas Goedert',
      totalGamesMissed: 2,
    });
  });
});
