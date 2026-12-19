import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playerAverage, starterRoster } from '../data/players.js';
import { getLeague, getNextLeagueGame, getStandings, recordLeagueGame, startNextLeagueSeason } from './league.js';
import { makeOffer, teamPlayers } from './playerPurchases.js';
import { offerPlayer } from './playerSales.js';

const profile = { teamName: 'Archers', teamColor: { primary: 'blue' }, roster: starterRoster,
  lineup: starterRoster.map((p) => p.id), coins: 200, tokens: 4 };
const clubs = getLeague(profile).teams;
const team = clubs[1];
const player = teamPlayers(profile, team)[0];

test('each club has a consistent roster and the home team shows its real players', () => {
  assert.deepEqual(teamPlayers(profile, clubs[0]), profile.roster);
  const players = clubs.slice(1).flatMap((t) => teamPlayers(profile, t));
  assert.equal(new Set(players.map((p) => p.name)).size, 126);
  assert.equal(new Set(players.map((p) => p.id)).size, 126);
  assert.deepEqual(teamPlayers(profile, getLeague(profile).teams[1])[0], player);
});

test('higher-ranked clubs have stronger starters and the top eight all clear 6', () => {
  const p = { ...profile, league: getLeague(profile) };
  const check = () => {
    let previous = Infinity;
    for (const [index, club] of getStandings(p).entries()) {
      if (club.id === 'player') continue;
      const players = teamPlayers(p, club);
      for (const pl of players) {
        for (const stat of [pl.batting, pl.pitching, pl.fielding, pl.speed]) {
          assert.ok(Number.isInteger(stat) && stat >= 1 && stat <= 10);
        }
        assert.ok(index < 8 ? playerAverage(pl) > 6 : playerAverage(pl) <= 6);
      }
      const total = players.reduce((sum, pl) => sum + playerAverage(pl), 0);
      assert.ok(total < previous);
      previous = total;
    }
  };
  check();
  p.league.teams[1].losses = 1;
  p.league.teams[1].runsAgainst = 10;
  check();
  assert.equal(teamPlayers(p, team)[0].id, player.id);
  assert.ok(playerAverage(teamPlayers(p, team)[0]) < playerAverage(player));
  assert.deepEqual(teamPlayers(p, clubs[0]), starterRoster);
});

test('offers check both skill and price, and a no costs nothing', () => {
  const p = structuredClone(profile);
  p.league = getLeague(p);
  p.league.teams[1].roster = [4, 7, 10].map((n) => ({
    id: String(n), batting: n, pitching: n, fielding: n, speed: n,
  }));
  const before = structuredClone(p);
  assert.equal(makeOffer(p, team.id, '4', 60).status, 'accepted');
  assert.equal(makeOffer(p, team.id, '7', 60).status, 'declined');
  assert.equal(makeOffer(p, team.id, '7', 105).status, 'accepted');
  assert.equal(makeOffer(p, team.id, '10', 150).status, 'accepted');
  assert.equal(makeOffer(p, team.id, '4', 1).status, 'declined');
  assert.deepEqual(p, before);
});

test('invalid offers never charge the buyer', () => {
  for (const amount of [0, -1, 151, 149.5, NaN, '150']) {
    assert.equal(makeOffer(profile, team.id, player.id, amount).status, 'invalid');
  }
  for (const p of [{ ...profile, coins: 149 }, { ...profile, roster: [...starterRoster, ...starterRoster.slice(0, 3)] }]) {
    assert.equal(makeOffer(p, team.id, player.id, 150).status, 'invalid');
  }
  for (const id of ['player', 'missing', clubs[2].id]) {
    assert.equal(makeOffer(profile, id, player.id, 150).status, 'invalid');
  }
});

test('the signing lasts through reload, games and the next season without duplicate charges', () => {
  const result = makeOffer(profile, team.id, player.id, 150);
  const saved = JSON.parse(JSON.stringify({ ...profile, ...result.updates }));
  assert.equal(saved.coins, 50);
  assert.equal(saved.tokens, 4);
  assert.equal(saved.lineup.at(-1), player.id);
  assert.deepEqual(saved.roster.at(-1), { ...player, position: null });
  assert.equal(makeOffer({ ...saved, coins: 300 }, team.id, player.id, 150).status, 'invalid');
  for (let i = 0; i < 20; i++) {
    const next = getNextLeagueGame(saved);
    saved.league = recordLeagueGame(saved, { leagueRound: next.round, opponentId: next.opponent.id, playerScore: 1, aiScore: 0 });
  }
  saved.league = startNextLeagueSeason(saved);
  const lineup = teamPlayers(saved, saved.league.teams[1]);
  assert.equal(lineup.length, 9);
  assert.ok(!lineup.some((p) => p.id === player.id));
  assert.equal(saved.league.seasonNumber, 2);
});

test('a sold player can be bought back once with skills intact', () => {
  const signed = { ...profile, ...makeOffer(profile, team.id, player.id, 150).updates };
  const sold = { ...signed, ...offerPlayer(signed, player.id, team.id, 100, 0).updates };
  assert.equal(teamPlayers(sold, sold.league.teams[1])[0].id, player.id);
  const bought = makeOffer(sold, team.id, player.id, 150).updates;
  assert.equal(bought.coins, 0);
  assert.deepEqual(bought.roster, signed.roster);
  assert.deepEqual(bought.league.teams[1].roster, []);
});
