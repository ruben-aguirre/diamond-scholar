import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getLeague, getStandings, startNextLeagueSeason } from './league.js';
import { getPostStudyPhase, GAME_PHASES } from './GameEngine.js';
import { advancePlayoffs, expirePlayoffs, getBracket, monthLater, nextPlayoffGame, startPlayoffs } from './playoffs.js';

const start = new Date(2026, 11, 19, 12).getTime();
const week = start + 7 * 86400000;
function finished(wins = 20) {
  const p = { teamName: 'Archers', teamColor: { primary: 'red' } };
  p.league = getLeague(p);
  for (const team of p.league.teams) Object.assign(team, { wins: 10, losses: 10 });
  Object.assign(p.league.teams[0], { wins, losses: 20 - wins });
  return p;
}
function result(p, win = true) {
  const next = nextPlayoffGame(p);
  return { playoff: true, seasonNumber: next.seasonNumber, leagueRound: next.round,
    opponentId: next.opponent.id, playerScore: win ? 4 : 1, aiScore: 2 };
}
function play(p, win = true, now = week) {
  p.league = JSON.parse(JSON.stringify(advancePlayoffs(p, result(p, win), now)));
}

test('only the top eight qualify and a spectator must still start the tournament', () => {
  const p = finished(0);
  assert.deepEqual(getBracket(p).seeds, getStandings(p).slice(0, 8).map(t => t.id));
  assert.ok(!getBracket(p).seeds.includes('player'));
  p.league = startPlayoffs(p, start);
  assert.equal(p.league.playoffs.deadline, null);
  assert.equal(nextPlayoffGame(p), null);
  assert.equal(p.league.playoffs.day, 0);
});

test('preview waits forever, guarantees eight unique seeds and does not change standings', () => {
  for (const wins of [9, 20]) {
    const p = finished(wins);
    if (wins === 9) p.league.teams.slice(8).forEach(t => Object.assign(t, { wins: 8, losses: 12 }));
    const standings = getStandings(p);
    const bracket = getBracket(p);
    assert.equal(bracket.seeds.indexOf('player'), wins === 9 ? 7 : 0);
    assert.equal(new Set(bracket.seeds).size, 8);
    assert.deepEqual(bracket.stages[0].flatMap(s => s.ids.map(id => bracket.seeds.indexOf(id)+1)), [1,8,4,5,2,7,3,6]);
    assert.equal(expirePlayoffs(p, start + 100 * 86400000), p.league);
    assert.equal(nextPlayoffGame(p), null);
    p.league = startPlayoffs(p, start);
    assert.equal(startPlayoffs(p, week), p.league);
    assert.equal(startNextLeagueSeason(p), p.league);
    assert.equal(expirePlayoffs(p, week), p.league);
    play(p);
    assert.equal(nextPlayoffGame(p).yourWins, 1);
    assert.deepEqual(getStandings(p), standings);
  }
});

test('only completed games reset the calendar month and an expired series is forfeited once', () => {
  assert.equal(monthLater(new Date(2028, 0, 31, 13)), new Date(2028, 1, 29, 13).getTime());
  assert.equal(monthLater(new Date(2027, 0, 31, 13)), new Date(2027, 1, 28, 13).getTime());
  const p = finished();
  p.league = startPlayoffs(p, start);
  const action = result(p);
  for (const patch of [{seasonNumber: 2}, {opponentId:'other'}, {aiScore:4}, {playerScore:-1}, {simulate:true}]) {
    assert.equal(advancePlayoffs(p, {...action, ...patch}, week), p.league);
  }
  play(p);
  assert.equal(advancePlayoffs(p, action, week), p.league);
  const deadline = monthLater(week);
  assert.equal(p.league.playoffs.deadline, deadline);
  assert.equal(expirePlayoffs(p, deadline - 1), p.league);
  const late = advancePlayoffs(p, result(p), deadline);
  assert.deepEqual(late, expirePlayoffs(p, deadline));
  p.league = late;
  assert.ok(late.playoffs.expired);
  assert.equal(late.playoffs.stages[0][0].winner, action.opponentId);
  assert.equal(nextPlayoffGame(p), null);
  assert.equal(expirePlayoffs(p, deadline + 1), late);
});

test('sweeps and deciding games advance 8 to 4 to 2 and a single champion', () => {
  for (const sweep of [true, false]) {
    const p = finished(20);
    const standings = getStandings(p);
    p.league = startPlayoffs(p, start);
    for (const needed of [2, 3, 4]) {
      assert.equal(p.league.playoffs.stages.at(-1).length, 2 ** (4 - needed));
      if (!sweep) for (let i = 1; i < needed; i++) play(p, false);
      for (let i = 0; i < needed; i++) play(p);
      const stage = p.league.playoffs.stages[needed - 2];
      for (const series of stage) {
        assert.equal(Math.max(...series.wins), needed);
        assert.ok(series.games.length <= needed * 2 - 1);
        assert.ok(series.games.every(([a,b]) => a !== b));
      }
    }
    assert.equal(p.league.playoffs.champion, 'player');
    assert.equal(p.league.playoffs.deadline, null);
    assert.deepEqual(getStandings(p), standings);
    const next = startNextLeagueSeason(p);
    assert.equal(next.previousSeason.champion, 'player');
    assert.equal(next.playoffs, null);
    assert.equal(next.seasonNumber, 2);
  }
});

test('eliminated teams watch without playing and expired finalists lose the title', () => {
  for (const wins of [0, 5]) {
    const p = finished();
    p.league = startPlayoffs(p, start);
    for (let i = 0; i < wins; i++) play(p);
    if (wins) p.league = expirePlayoffs(p, monthLater(week));
    else { play(p, false); play(p, false); }
    assert.equal(nextPlayoffGame(p), null);
    for (let i = 0; !p.league.playoffs.champion && i < 16; i++) {
      const action = { simulate: true, leagueRound: p.league.playoffs.day, seasonNumber: 1 };
      p.league = advancePlayoffs(p, action, week);
    }
    assert.ok(p.league.playoffs.champion && p.league.playoffs.champion !== 'player');
  }
});

test('playoff ties go to extra innings even after a perfect study break', () => {
  const game = { playoff: true, inning: 3, totalInnings: 3, playerScore: 1, aiScore: 1 };
  assert.equal(getPostStudyPhase(game, 5), GAME_PHASES.BATTING);
  assert.equal(getPostStudyPhase({...game, playerScore: 2}, 5), GAME_PHASES.BONUS_ROUND);
});
