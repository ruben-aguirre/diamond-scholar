import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getLeague, getNextLeagueGame, getPlayoffOdds, getRoundFixtures, getStandings,
  recordLeagueGame, startNextLeagueSeason, PLAYER_TEAM_ID, PLAYOFF_TEAMS,
} from './league.js';

const profile = { teamName: 'My Sluggers', teamColor: { primary: '#123456' } };

function result(p, playerScore = 5, aiScore = 2) {
  const next = getNextLeagueGame(p);
  return {
    leagueRound: next.round, seasonNumber: next.seasonNumber,
    opponentId: next.opponent.id, playerScore, aiScore,
  };
}

function finish(p, playerScore = 5, aiScore = 2) {
  return { ...p, league: recordLeagueGame(p, result(p, playerScore, aiScore)) };
}

for (const [outcomes, rates] of [
  ['LW', [0, 5]], ['WLW', [5, 0, 5]], ['WWL', [5, 10, 5]],
  ['LLLWWWW', [0, 0, 0, 5, 10, 15, 20]], ['TWTL', [0, 5, 5, 0]],
]) {
  test(`game order ${outcomes} changes the saved rate one result at a time`, () => {
    let p = { ...profile };
    assert.equal(getPlayoffOdds(p)[PLAYER_TEAM_ID], 0);
    [...outcomes].forEach((outcome, index) => {
      p = finish(p, outcome === 'L' ? 2 : 5, outcome === 'W' ? 2 : 5);
      assert.equal(getPlayoffOdds(p)[PLAYER_TEAM_ID], rates[index]);
      assert.equal(p.league.teams[0].playoffRate, rates[index]);
    });
  });
}

test('every playing team moves five points per result and resting teams keep their rate', () => {
  let p = { ...profile, league: getLeague(profile) };
  for (let day = 0; day < 15; day += 1) {
    const beforeRates = getPlayoffOdds(p);
    const beforeTeams = new Map(p.league.teams.map((team) => [team.id, { ...team }]));
    const next = getNextLeagueGame(p);
    const playing = new Set(getRoundFixtures(p.league, next.round).flat());
    p = finish(p, day % 3, 1);
    const afterRates = getPlayoffOdds(p);
    for (const team of p.league.teams) {
      const before = beforeTeams.get(team.id);
      const change = team.wins > before.wins ? 5 : team.losses > before.losses ? -5 : 0;
      assert.equal(afterRates[team.id], Math.max(0, Math.min(100, beforeRates[team.id] + change)));
      if (!playing.has(team.id)) assert.deepEqual(team, before);
    }
  }
  assert.equal(PLAYOFF_TEAMS, 8);
});

test('the saved rate stops at 100 and falls five points after a loss', () => {
  const league = getLeague(profile);
  league.teams[0].playoffRate = 95;
  let p = finish({ ...profile, league });
  assert.equal(getPlayoffOdds(p)[PLAYER_TEAM_ID], 100);
  p = finish(p);
  assert.equal(getPlayoffOdds(p)[PLAYER_TEAM_ID], 100);
  p = finish(p, 2, 5);
  assert.equal(getPlayoffOdds(p)[PLAYER_TEAM_ID], 95);
});

test('saved rates survive reloads and reading them does not change the profile', () => {
  let p = finish(profile, 2, 5);
  p = finish(p);
  p.coins = 123;
  p.tokens = 4;
  const before = JSON.stringify(p);
  const odds = getPlayoffOdds(p);
  assert.equal(odds[PLAYER_TEAM_ID], 5);
  assert.deepEqual(getPlayoffOdds(JSON.parse(before)), odds);
  assert.deepEqual(getPlayoffOdds(p), odds);
  assert.equal(JSON.stringify(p), before);
});

test('invalid and duplicate results leave all saved rates unchanged', () => {
  const firstResult = result(profile);
  const p = { ...profile, league: recordLeagueGame(profile, firstResult) };
  const before = JSON.stringify(p);
  for (const invalid of [firstResult, { ...result(p), playerScore: -1 },
    { ...result(p), opponentId: 'unknown' }, { ...result(p), seasonNumber: 99 }]) {
    assert.strictEqual(recordLeagueGame(p, invalid), p.league);
    assert.equal(JSON.stringify(p), before);
  }
});

test('finished seasons retain their saved rates and the next season resets all teams', () => {
  let p = { ...profile };
  for (let i = 0; i < 20; i += 1) p = finish(p, i === 0 ? 2 : 5, i === 0 ? 5 : 2);
  assert.equal(getPlayoffOdds(p)[PLAYER_TEAM_ID], 95);
  const finalStandings = getStandings(p);
  const next = { ...p, league: startNextLeagueSeason(p) };
  assert.ok(Object.values(getPlayoffOdds(next)).every((rate) => rate === 0));
  assert.ok(next.league.teams.every((team) => team.playoffRate === 0));
  assert.deepEqual(next.league.previousSeason.standings, finalStandings);
  assert.equal(next.league.previousSeason.standings.find((team) => team.id === PLAYER_TEAM_ID).playoffRate, 95);
});

test('older saves use their records once, then save each future result in order', () => {
  const league = getLeague(profile);
  for (const team of league.teams) delete team.playoffRate;
  Object.assign(league.teams[0], { wins: 0, losses: 5 });
  let p = { ...profile, league };
  const before = JSON.stringify(p);
  assert.equal(getPlayoffOdds(p)[PLAYER_TEAM_ID], 0);
  assert.equal(JSON.stringify(p), before);
  p = finish(p);
  assert.equal(getPlayoffOdds(p)[PLAYER_TEAM_ID], 5);
  p = finish(p);
  assert.equal(getPlayoffOdds(p)[PLAYER_TEAM_ID], 10);
  assert.equal(p.league.teams[0].playoffRate, 10);
});

test('missing or invalid rates fall back to records, while valid saved rates take precedence', () => {
  const league = getLeague(profile);
  const values = [undefined, null, NaN, '25', -5, 105, 0, 45, 100];
  league.teams = league.teams.map((team, index) => ({
    ...team, wins: 6, losses: 2, playoffRate: values[index % values.length],
  }));
  const odds = getPlayoffOdds({ ...profile, league });
  const expected = [20, 20, 20, 20, 20, 20, 0, 45, 100];
  league.teams.forEach((team, index) => assert.equal(odds[team.id], expected[index % expected.length]));
});

test('version-one repair supplies the legacy baseline without changing the original save', () => {
  const records = [[1,0,0,5,2],[0,2,0,5,9],[1,0,0,9,5],[2,0,0,14,3],[1,1,0,13,11],
    [2,0,0,16,11],[0,2,0,7,12],[1,1,0,9,9],[1,1,0,12,13],[1,1,0,9,8],
    [1,1,0,7,9],[1,1,0,8,8],[0,2,0,7,12],[1,1,0,15,18],[1,1,0,5,12]];
  const league = { ...getLeague(profile), version: 1, round: 2 };
  league.teams = league.teams.map((team, index) => {
    const [wins, losses, ties, runsFor, runsAgainst] = records[index];
    const legacyTeam = { ...team, wins, losses, ties, runsFor, runsAgainst };
    delete legacyTeam.playoffRate;
    return legacyTeam;
  });
  const p = { ...profile, league };
  const before = JSON.stringify(p);
  const odds = getPlayoffOdds(p);
  assert.deepEqual(odds, getPlayoffOdds({ ...p, league: getLeague(p) }));
  assert.equal(odds[PLAYER_TEAM_ID], 5);
  assert.equal(JSON.stringify(p), before);
  const next = finish(p, 2, 5);
  assert.equal(getPlayoffOdds(next)[PLAYER_TEAM_ID], 0);
  assert.equal(next.league.teams[0].playoffRate, 0);
});
