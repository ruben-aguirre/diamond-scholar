import { TEAM_CHOICES } from '../data/teams.js';

export const PLAYER_TEAM_ID = 'player';
export const SEASON_GAMES = 20;
export const PLAYOFF_TEAMS = 8;

const emptyRecord = { wins: 0, losses: 0, ties: 0, runsFor: 0, runsAgainst: 0 };

// Older profiles start a fresh league without changing their career stats.
export function getLeague(profile) {
  if (profile.league?.version === 2) return profile.league;
  if (profile.league?.version === 1) return repairExtraRounds(profile.league);
  const playerName = profile.teamName.trim().toLowerCase();
  const teams = TEAM_CHOICES.filter((team) => team.name.toLowerCase() !== playerName)
    .slice(0, 14).map((team) => ({ ...team, ...emptyRecord }));
  return {
    version: 2,
    round: 0,
    teams: [{ id: PLAYER_TEAM_ID, ...emptyRecord }, ...teams],
  };
}

export function getLeagueSeason(profile) {
  const league = getLeague(profile);
  const team = league.teams[0];
  const gamesPlayed = team.wins + team.losses + team.ties;
  return {
    number: league.seasonNumber || 1,
    gamesPlayed,
    totalGames: SEASON_GAMES,
    gamesRemaining: Math.max(0, SEASON_GAMES - gamesPlayed),
    complete: gamesPlayed >= SEASON_GAMES,
  };
}

export function startNextLeagueSeason(profile) {
  const league = getLeague(profile);
  const season = getLeagueSeason(profile);
  if (!season.complete) return league;
  return {
    ...league,
    round: 0,
    seasonNumber: season.number + 1,
    scheduleStartDate: null,
    previousSeason: { number: season.number, standings: getStandings(profile) },
    teams: league.teams.map((team) => ({ ...team, ...emptyRecord })),
  };
}

// Circle schedule: every club plays every other club once in 15 rounds.
// With an odd number of teams, one club rests each round.
export function getRoundFixtures(league, round = league.round) {
  const rotating = [...league.teams.slice(1).map((team) => team.id), null];
  const turn = round % rotating.length;
  const order = [PLAYER_TEAM_ID, ...rotating.slice(turn), ...rotating.slice(0, turn)];
  return Array.from({ length: order.length / 2 }, (_, i) => [order[i], order[order.length - 1 - i]])
    .filter(([a, b]) => a !== null && b !== null);
}

export function getNextLeagueGame(profile) {
  const league = getLeague(profile);
  const season = getLeagueSeason(profile);
  if (season.complete) return null;
  let round = league.round;
  let fixture = getRoundFixtures(league, round).find((pair) => pair.includes(PLAYER_TEAM_ID));
  while (!fixture) {
    round += 1;
    fixture = getRoundFixtures(league, round).find((pair) => pair.includes(PLAYER_TEAM_ID));
  }
  return {
    round,
    day: league.teams[0].wins + league.teams[0].losses + league.teams[0].ties + 1,
    seasonNumber: season.number,
    totalGames: season.totalGames,
    opponent: league.teams.find((team) => team.id === fixture.find((id) => id !== PLAYER_TEAM_ID)),
  };
}

// A repeatable roll keeps React's state-update retries from changing results.
function simulatedScore(round, id) {
  let seed = round + 1;
  for (const letter of id) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619);
  seed = Math.imul(seed ^ (seed >>> 16), 2246822507);
  return (seed >>> 0) % 10;
}

function simulatedScores(round, a, b) {
  const scoreA = simulatedScore(round, a);
  const scoreB = simulatedScore(round, b);
  return [scoreA, scoreB === scoreA ? scoreB + 1 : scoreB];
}

function updateRecord(team, scored, allowed, direction = 1) {
  team.wins += scored > allowed ? direction : 0;
  team.losses += scored < allowed ? direction : 0;
  team.ties += scored === allowed ? direction : 0;
  team.runsFor += scored * direction;
  team.runsAgainst += allowed * direction;
}

// Version 1 added CPU-only rest rounds alongside the player's next game.
// Undo those repeatable simulated results, preserving all actual player games.
function repairExtraRounds(league) {
  const teams = league.teams.map((team) => ({ ...team }));
  const byId = new Map(teams.map((team) => [team.id, team]));
  for (let round = 0; round < league.round; round += 1) {
    const fixtures = getRoundFixtures(league, round);
    if (fixtures.some((pair) => pair.includes(PLAYER_TEAM_ID))) continue;
    for (const [a, b] of fixtures) {
      const [scoreA, scoreB] = simulatedScores(round, a, b);
      updateRecord(byId.get(a), scoreA, scoreB, -1);
      updateRecord(byId.get(b), scoreB, scoreA, -1);
    }
  }
  return { ...league, version: 2, teams };
}

export function recordLeagueGame(profile, result) {
  const league = getLeague(profile);
  const next = getNextLeagueGame(profile);
  if (!next || (result.seasonNumber ?? 1) !== next.seasonNumber
    || result.leagueRound !== next.round || result.opponentId !== next.opponent.id
    || !Number.isInteger(result.playerScore) || result.playerScore < 0
    || !Number.isInteger(result.aiScore) || result.aiScore < 0) return league;

  const teams = league.teams.map((team) => ({ ...team }));
  const byId = new Map(teams.map((team) => [team.id, team]));
  function record(a, b, scoreA, scoreB) {
    for (const [id, scored, allowed] of [[a, scoreA, scoreB], [b, scoreB, scoreA]]) {
      const team = byId.get(id);
      updateRecord(team, scored, allowed);
    }
  }
  // One finished player game is one league day: process only its fixtures.
  // Skipped player rest rounds never create extra computer games.
  for (const [a, b] of getRoundFixtures(league, next.round)) {
    if (a === PLAYER_TEAM_ID || b === PLAYER_TEAM_ID) {
      record(PLAYER_TEAM_ID, next.opponent.id, result.playerScore, result.aiScore);
    } else {
      const [scoreA, scoreB] = simulatedScores(next.round, a, b);
      record(a, b, scoreA, scoreB);
    }
  }
  return { ...league, round: next.round + 1, teams };
}

function winningPercentage(team) {
  const games = team.wins + team.losses + team.ties;
  return games ? (team.wins + team.ties / 2) / games : 0;
}

function compareStandings(a, b) {
  return winningPercentage(b) - winningPercentage(a) || b.wins - a.wins
    || (b.runsFor - b.runsAgainst) - (a.runsFor - a.runsAgainst)
    || a.name.localeCompare(b.name);
}

export function getStandings(profile) {
  return getLeague(profile).teams.map((team) => {
    const gamesPlayed = team.wins + team.losses + team.ties;
    return {
      ...team,
      name: team.id === PLAYER_TEAM_ID ? profile.teamName : team.name,
      primary: team.id === PLAYER_TEAM_ID ? profile.teamColor.primary : team.primary,
      gamesPlayed,
      percentage: winningPercentage(team),
    };
  }).sort(compareStandings);
}

export function getPlayoffOdds(profile) {
  const league = getLeague(profile);
  const season = getLeagueSeason(profile);
  const standings = getStandings(profile);
  const odds = Object.fromEntries(standings.map((team, index) => [team.id,
    season.complete && index < PLAYOFF_TEAMS ? 100 : 0]));
  if (season.complete) return odds;

  const projected = standings.map((team) => ({ ...team }));
  const byId = new Map(projected.map((team) => [team.id, team]));
  const currentById = new Map(standings.map((team) => [team.id, team]));
  const player = currentById.get(PLAYER_TEAM_ID);
  const strength = (team) => (team.wins + team.ties / 2 + 2) / (team.gamesPlayed + 4);
  const playerStrength = strength(player);
  const matchups = [];
  let round = league.round;
  while (matchups.length < season.gamesRemaining) {
    const fixtures = getRoundFixtures(league, round);
    if (fixtures.some((pair) => pair.includes(PLAYER_TEAM_ID))) {
      for (const [a, b] of fixtures) {
        if (a === PLAYER_TEAM_ID || b === PLAYER_TEAM_ID) {
          const opponent = currentById.get(a === PLAYER_TEAM_ID ? b : a);
          const opponentStrength = strength(opponent);
          const winWeight = playerStrength * (1 - opponentStrength);
          matchups.push({
            opponentId: opponent.id,
            winChance: winWeight / (winWeight + (1 - playerStrength) * opponentStrength),
            tieChance: (player.ties + opponent.ties + 1)
              / (player.gamesPlayed + opponent.gamesPlayed + 20),
          });
        } else {
          const [scoreA, scoreB] = simulatedScores(round, a, b);
          updateRecord(byId.get(a), scoreA, scoreB);
          updateRecord(byId.get(b), scoreB, scoreA);
        }
      }
    }
    round += 1;
  }

  // CPU scores are fixed by the game; only future player games need sampling.
  let seed = 0x51f15e;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const samples = 2000;
  for (let sample = 0; sample < samples; sample += 1) {
    const teams = projected.map((team) => ({ ...team }));
    const sampleById = new Map(teams.map((team) => [team.id, team]));
    const samplePlayer = sampleById.get(PLAYER_TEAM_ID);
    for (const matchup of matchups) {
      const roll = random();
      const lowScore = Math.floor(random() * 7);
      const margin = 1 + Math.floor(random() * 4);
      let playerScore = lowScore;
      let opponentScore = lowScore;
      if (roll >= matchup.tieChance) {
        if (roll < matchup.tieChance + (1 - matchup.tieChance) * matchup.winChance) {
          playerScore += margin;
        } else {
          opponentScore += margin;
        }
      }
      updateRecord(samplePlayer, playerScore, opponentScore);
      updateRecord(sampleById.get(matchup.opponentId), opponentScore, playerScore);
    }
    for (const team of teams.sort(compareStandings).slice(0, PLAYOFF_TEAMS)) {
      odds[team.id] += 1;
    }
  }
  for (const id of Object.keys(odds)) odds[id] = odds[id] * 100 / samples;
  return odds;
}
