import { playerAverage } from '../data/players.js';
import { TEAM_CHOICES } from '../data/teams.js';
import { MAX_TEAM } from './cardPacks.js';
import { getLeague, getStandings, PLAYER_TEAM_ID, PLAYOFF_TEAMS } from './league.js';

const positions = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];
const first = 'Nico Miles Theo Luis Caleb Kai Owen Dante Eli Finn Jesse Max Omar Ben Ty Leo Hugo Jay Andre Marco Sam Jude'.split(' ');
const last = 'Banks Cruz Brooks Vega Park Reyes Ford Moon Chen Lewis Reed Flores Rivera Lake Fox Soto Hill Bell Stone Woods King Young Diaz Ross West Cole Santos Silva Walker Green Grant'.split(' ');

// Only save changes to the starting nine. team.roster holds earlier transfers.
function starter(team, position, slot, rank) {
  const generation = team.callUps?.[position] || 0;
  const club = TEAM_CHOICES.findIndex((t) => t.id === team.id);
  const n = club * positions.length + slot + generation * 271;
  let seed = n + 1;
  function skill() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return 3 + ((seed >>> 12) % 6);
  }
  const name = first[(n * 7) % first.length] + ' ' + last[(n * 5) % last.length];
  // Spread ratings around the club average without changing the total for
  // the starting nine. Even the lowest starter at rank 8 gets 25/4.
  const variation = [-2, -2, -1, -1, 0, 1, 1, 2, 2][(slot * 5 + club) % 9];
  const target = (rank <= PLAYOFF_TEAMS ? 35 : 31) - rank + variation;
  const skills = [skill(), position === 'P' ? 5 + skill() % 5 : skill() - 2, skill(), skill()];
  let difference = target - skills.reduce((sum, value) => sum + value, 0);
  // Adjust one point per skill per pass, keeping each player's strengths.
  for (let i = 0; difference !== 0; i++) {
    const index = (i + n) % skills.length;
    const step = Math.sign(difference);
    const next = skills[index] + step;
    if (next < 1 || next > 10) continue;
    skills[index] = next;
    difference -= step;
  }
  return {
    id: 'league-' + team.id + '-' + position + '-' + generation,
    name, position, tier: 'starter',
    batting: skills[0], pitching: skills[1], fielding: skills[2], speed: skills[3],
  };
}

export function teamPlayers(profile, team) {
  if (team.id === PLAYER_TEAM_ID) return profile.roster;
  const rank = getStandings(profile).findIndex((t) => t.id === team.id) + 1;
  return [...(team.roster || []), ...positions.map((pos, i) => starter(team, pos, i, rank))];
}

export function evaluateSigning(profile, player, amount) {
  if (!player || !Number.isInteger(amount) || amount < 1 || amount > 150
    || !(profile.coins >= amount) || profile.roster.length >= MAX_TEAM
    || profile.roster.some((p) => p.id === player.id)) return { status: 'invalid' };
  // An overall 4 takes 60 coins, a 7 takes 105, and a perfect 10 takes 150.
  const minimum = Math.ceil(playerAverage(player) * 15);
  if (amount < minimum) return { status: 'declined' };
  const signed = { ...player, position: null };
  delete signed.transferPrice;
  return {
    status: 'accepted',
    updates: {
      coins: profile.coins - amount,
      roster: [...profile.roster, signed],
      lineup: [...(profile.lineup || profile.roster.map((p) => p.id)), player.id],
    },
  };
}

export function makeOffer(profile, teamId, playerId, amount) {
  const league = getLeague(profile);
  const team = league.teams.find((t) => t.id === teamId && t.id !== PLAYER_TEAM_ID);
  if (!team) return { status: 'invalid' };
  const player = teamPlayers(profile, team).find((p) => p.id === playerId);
  const result = evaluateSigning(profile, player, amount);
  if (result.status !== 'accepted') return result;

  const seller = { ...team };
  if (team.roster?.some((p) => p.id === playerId)) {
    seller.roster = team.roster.filter((p) => p.id !== playerId);
  } else {
    const pos = player.position;
    seller.callUps = { ...team.callUps, [pos]: (team.callUps?.[pos] || 0) + 1 };
  }
  result.updates.league = { ...league, teams: league.teams.map((t) => t.id === teamId ? seller : t) };
  return result;
}
