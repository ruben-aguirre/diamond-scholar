import { test } from 'node:test';
import assert from 'node:assert/strict';
import { starterRoster } from '../data/players.js';
import { availableAgents, buyTokens, offerAgent } from './giftShop.js';
import { offerPlayer } from './playerSales.js';
import { getLeague } from './league.js';

const profile = { teamName: 'Archers', tokens: 10, coins: 0, roster: starterRoster, lineup: starterRoster.map(p => p.id) };
const [first, second] = availableAgents(profile);

test('50 coins buy 2 tokens, including with a full roster or an older save', () => {
  for (const coins of [undefined, 0, 49, 50.5]) assert.equal(buyTokens({ ...profile, coins }), null);
  assert.deepEqual(buyTokens({ coins: 50 }), { coins: 0, tokens: 2 });
  const p = { ...profile, coins: 101, tokens: 1, roster: [...starterRoster, ...starterRoster.slice(0, 3)] };
  Object.assign(p, buyTokens(p));
  assert.deepEqual(buyTokens(p), { coins: 1, tokens: 5 });
  Object.assign(p, buyTokens(p));
  assert.equal(buyTokens(p), null);
});

test('a veteran can decline then sign directly without changing team standings', () => {
  const p = { ...profile, coins: 50, tokens: 0 };
  assert.ok(availableAgents(p).every(a => a.yearsPlayed === 6));
  assert.equal(offerAgent(p, first.id, 49).status, 'declined');
  assert.equal(offerAgent(p, second.id, 49).status, 'declined');
  assert.equal(p.coins, 50);
  const signed = JSON.parse(JSON.stringify({ ...p, ...offerAgent(p, first.id, 50).updates }));
  assert.equal(signed.coins, 0);
  assert.equal(signed.tokens, 0);
  assert.equal(signed.lineup.at(-1), first.id);
  assert.deepEqual(signed.roster.at(-1), { ...first, position: null });
  assert.deepEqual(getLeague(signed), getLeague(p));
  assert.equal(offerAgent({ ...signed, coins: 150 }, first.id, 150).status, 'invalid');
  const sold = { ...signed, ...offerPlayer(signed, first.id, getLeague(signed).teams[1].id, 100, 0).updates };
  assert.equal(sold.roster.length, 9);
  assert.equal(offerAgent(sold, first.id, 100).status, 'invalid');
  assert.equal(availableAgents(profile).length, 12);
});

test('earlier signings stay signed and all six new veterans can join the team', () => {
  const signedAgents = ['finn-frost', 'rafa-rios', 'will-archer', 'jax-porter', 'eddie-sparks', 'milo-vega']
    .map(name => 'veteran-' + name);
  const saved = { ...profile, coins: 150, signedAgents };
  const newcomers = availableAgents(saved);
  assert.equal(new Set(newcomers.map(p => p.id)).size, 6);
  assert.equal(new Set(availableAgents(profile).map(p => p.position)).size, 9);
  for (const agent of newcomers) {
    const result = offerAgent(saved, agent.id, 150);
    assert.equal(result.status, 'accepted');
    assert.equal(result.updates.roster.at(-1).id, agent.id);
    assert.equal(availableAgents({ ...saved, ...result.updates }).length, 5);
  }
});

test('direct offers require a valid agent, funds, space and a whole number from 1 through 150', () => {
  const p = { ...profile, coins: 200 };
  for (const n of [0, 1.5, 151, NaN]) assert.equal(offerAgent(p, first.id, n).status, 'invalid');
  assert.equal(offerAgent(profile, first.id, 1).status, 'invalid');
  assert.equal(offerAgent(p, 'missing', 100).status, 'invalid');
  assert.equal(offerAgent(p, first.id, 1).status, 'declined');
  assert.equal(offerAgent(p, second.id, 150).status, 'accepted');
  assert.equal(offerAgent({ ...p, roster: [...starterRoster, ...starterRoster.slice(0, 3)] }, second.id, 150).status, 'invalid');
});
