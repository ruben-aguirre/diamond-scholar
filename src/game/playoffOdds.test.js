import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getLeague, getNextLeagueGame, getPlayoffOdds, getRoundFixtures, getStandings,
  recordLeagueGame, startNextLeagueSeason, PLAYER_TEAM_ID, PLAYOFF_TEAMS,
} from './league.js';

const profile = { teamName: 'My Sluggers', teamColor: { primary: '#123456' } };

function finish(p, playerScore = 5, aiScore = 2) {
  const next = getNextLeagueGame(p);
  return {
    ...p,
    league: recordLeagueGame(p, {
      leagueRound: next.round, seasonNumber: next.seasonNumber,
      opponentId: next.opponent.id, playerScore, aiScore,
    }),
  };
}

test('playoff estimates are repeatable, read-only, bounded, and total eight places', () => {
  let p = { ...profile };
  for (let i = 0; i < 11; i += 1) p = finish(p, i % 3, 1);
  const before = JSON.stringify(p);
  const odds = getPlayoffOdds(p);
  assert.deepEqual(getPlayoffOdds(p), odds);
  assert.equal(JSON.stringify(p), before);
  assert.deepEqual(Object.keys(odds).sort(), p.league.teams.map((team) => team.id).sort());
  assert.ok(Object.values(odds).every((chance) => Number.isFinite(chance) && chance >= 0 && chance <= 100));
  assert.ok(Math.abs(Object.values(odds).reduce((sum, chance) => sum + chance, 0)
    - PLAYOFF_TEAMS * 100) < 1e-9);
});

test('finished seasons give exactly 100 percent to the top eight using actual tiebreakers', () => {
  const league = getLeague(profile);
  league.teams = league.teams.map((team, index) => ({
    ...team, wins: 9, losses: 9, ties: 2, runsFor: 100 + index, runsAgainst: 100,
  }));
  const p = { ...profile, league };
  const odds = getPlayoffOdds(p);
  const qualifiers = new Set(getStandings(p).slice(0, PLAYOFF_TEAMS).map((team) => team.id));
  for (const team of league.teams) assert.equal(odds[team.id], qualifiers.has(team.id) ? 100 : 0);
  assert.equal(Object.values(odds).filter((chance) => chance === 100).length, 8);
});

test('the forecast uses real remaining CPU scores and skips the player rest round', () => {
  const league = getLeague(profile);
  for (const team of league.teams) Object.assign(team, {
    wins: 1, losses: 18, ties: 0, runsFor: 50, runsAgainst: 100,
  });
  Object.assign(league.teams[0], { wins: 19, losses: 0 });
  const p = { ...profile, league };
  const next = getNextLeagueGame(p);
  assert.equal(next.round, 1);
  const contenders = getRoundFixtures(league, next.round)
    .find((pair) => !pair.includes(PLAYER_TEAM_ID));
  for (const team of league.teams.filter((team) => contenders.includes(team.id))) {
    Object.assign(team, { wins: 9, losses: 9, runsFor: 80, runsAgainst: 80 });
  }
  for (const team of league.teams.filter((team) => team.id !== PLAYER_TEAM_ID
    && !contenders.includes(team.id)).slice(0, 6)) {
    Object.assign(team, { wins: 18, losses: 1 });
  }
  const odds = getPlayoffOdds(p);
  for (const [playerScore, aiScore] of [[0, 10], [4, 4], [10, 0]]) {
    const final = getStandings(finish(p, playerScore, aiScore));
    const qualifiers = new Set(final.slice(0, PLAYOFF_TEAMS).map((team) => team.id));
    for (const team of league.teams) assert.equal(odds[team.id], qualifiers.has(team.id) ? 100 : 0);
  }
  assert.deepEqual(getPlayoffOdds({ ...p, league: { ...league, round: 1 } }), odds);
});

test('better current results improve the player chance instead of using rank alone', () => {
  let winning = { ...profile };
  let losing = { ...profile };
  for (let i = 0; i < 8; i += 1) {
    winning = finish(winning, 5, 2);
    losing = finish(losing, 2, 5);
  }
  assert.ok(getPlayoffOdds(winning)[PLAYER_TEAM_ID] > getPlayoffOdds(losing)[PLAYER_TEAM_ID]);
});

test('fresh and restarted seasons ignore previous-season results and unrelated profile fields', () => {
  const fresh = getPlayoffOdds(profile);
  assert.deepEqual(getPlayoffOdds({ ...profile, league: getLeague(profile), coins: 99 }), fresh);
  let p = { ...profile };
  for (let i = 0; i < 20; i += 1) p = finish(p);
  assert.deepEqual(getPlayoffOdds({ ...p, league: startNextLeagueSeason(p) }), fresh);
});

test('old version-one saves are repaired before forecasting without changing their records', () => {
  const records = [[1,0,0,5,2],[0,2,0,5,9],[1,0,0,9,5],[2,0,0,14,3],[1,1,0,13,11],
    [2,0,0,16,11],[0,2,0,7,12],[1,1,0,9,9],[1,1,0,12,13],[1,1,0,9,8],
    [1,1,0,7,9],[1,1,0,8,8],[0,2,0,7,12],[1,1,0,15,18],[1,1,0,5,12]];
  const league = { ...getLeague(profile), version: 1, round: 2 };
  league.teams = league.teams.map((team, index) => {
    const [wins, losses, ties, runsFor, runsAgainst] = records[index];
    return { ...team, wins, losses, ties, runsFor, runsAgainst };
  });
  const p = { ...profile, league };
  const before = JSON.stringify(p);
  assert.deepEqual(getPlayoffOdds(p), getPlayoffOdds({ ...p, league: getLeague(p) }));
  assert.equal(JSON.stringify(p), before);
});
