import { evaluateSigning } from './playerPurchases.js';

export const TOKEN_COST = 10;
export const COIN_REWARD = 50;

export function exchangeTokens(profile) {
  if (!Number.isInteger(profile.tokens) || profile.tokens < TOKEN_COST) return null;
  return { tokens: profile.tokens - TOKEN_COST, coins: (profile.coins || 0) + COIN_REWARD };
}

const veterans = [
  ['Finn Frost', 'C', 4, 1, 5, 3],
  ['Rafa Rios', 'CF', 5, 2, 5, 8],
  ['Will Archer', 'P', 4, 9, 6, 4],
  ['Jax Porter', '1B', 9, 3, 8, 6],
  ['Eddie Sparks', 'SS', 8, 4, 10, 9],
  ['Milo Vega', 'RF', 10, 6, 9, 9],
  ['Toby Lane', '2B', 3, 1, 5, 4],
  ['Diego Lunares', 'LF', 5, 1, 4, 10],
  ['Brody Knox', '3B', 8, 2, 8, 5],
  ['Zane Wilder', 'P', 5, 10, 7, 4],
  ['Mateo Bravo', 'C', 8, 5, 10, 5],
  ['Cody Comet', 'CF', 9, 5, 9, 10],
].map(([name, position, batting, pitching, fielding, speed]) => ({
  id: 'veteran-' + name.toLowerCase().replace(' ', '-'),
  name, position, batting, pitching, fielding, speed, yearsPlayed: 6, tier: 'starter',
}));

export function availableAgents(profile) {
  return veterans.filter((p) => !profile.signedAgents?.includes(p.id));
}

export function offerAgent(profile, id, amount) {
  const player = availableAgents(profile).find((p) => p.id === id);
  const result = evaluateSigning(profile, player, amount);
  if (result.status === 'accepted') {
    // A veteran who later gets sold belongs to that team, not the free agent pool.
    result.updates.signedAgents = [...(profile.signedAgents || []), id];
  }
  return result;
}
