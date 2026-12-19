import { getLeague, getLeagueSeason, getStandings, PLAYER_TEAM_ID, PLAYOFF_TEAMS } from './league.js';

export const rounds = [
  { name: 'Quarterfinals', wins: 2 },
  { name: 'Semifinals', wins: 3 },
  { name: 'World Series', wins: 4 },
];

function pair(ids) {
  return Array.from({ length: ids.length / 2 }, (_, i) => ({
    ids: ids.slice(2 * i, 2 * i + 2), wins: [0, 0], games: [], winner: null,
  }));
}

// Previewing the field never starts a game or writes a save.
export function getBracket(profile) {
  const league = getLeague(profile);
  if (!getLeagueSeason(profile).complete) return null;
  if (league.playoffs) return league.playoffs;
  const seeds = getStandings(profile).slice(0, PLAYOFF_TEAMS).map(t => t.id);
  const draw = [1, 8, 4, 5, 2, 7, 3, 6].map(n => seeds[n - 1]);
  return { seeds, stages: [pair(draw)], day: 0, champion: null };
}

// One calendar month at the same local time, clamped to the last day of a shorter month.
export function monthLater(now) {
  const date = new Date(now);
  const day = date.getDate();
  date.setMonth(date.getMonth() + 1, 1);
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return date.setDate(Math.min(day, last));
}

export function startPlayoffs(profile, now = Date.now()) {
  const league = getLeague(profile);
  const bracket = getBracket(profile);
  if (!bracket || league.playoffs) return league;
  return { ...league, playoffs: { ...bracket, deadline: bracket.seeds.includes(PLAYER_TEAM_ID) ? monthLater(now) : null } };
}

export function nextPlayoffGame(profile) {
  const league = getLeague(profile);
  const bracket = league.playoffs;
  if (!bracket || bracket.champion) return null;
  const series = bracket.stages.at(-1).find(s => !s.winner && s.ids.includes(PLAYER_TEAM_ID));
  if (!series) return null;
  const side = series.ids.indexOf(PLAYER_TEAM_ID);
  const stage = rounds[bracket.stages.length - 1];
  return {
    playoff: true, seasonNumber: league.seasonNumber || 1, round: bracket.day,
    stage: stage.name, day: series.games.length + 1, totalGames: stage.wins * 2 - 1,
    yourWins: series.wins[side], theirWins: series.wins[1 - side],
    opponent: league.teams.find(t => t.id === series.ids[1 - side]),
  };
}

// Stable scores for the same saved day, including React retries.
function computerGame(series, season, day) {
  let seed = season * 131 + day;
  for (const c of series.ids.join('/')) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  seed = Math.imul(seed ^ (seed >>> 16), 2246822507) >>> 0;
  const a = seed % 9;
  const b = (seed >>> 12) % 9;
  return [a, b === a ? b + 1 : b];
}

// Only a finished player game or an explicit spectator action can advance a day.
export function advancePlayoffs(profile, action, now = Date.now()) {
  const league = getLeague(profile);
  const bracket = league.playoffs;
  if (!bracket || bracket.champion || action.seasonNumber !== (league.seasonNumber || 1)
    || action.leagueRound !== bracket.day) return league;
  const next = nextPlayoffGame(profile);
  if (bracket.deadline && now >= bracket.deadline) return expirePlayoffs(profile, now);
  const { playerScore, aiScore } = action;
  if (next) {
    if (!action.playoff || action.simulate || action.opponentId !== next.opponent.id
      || ![playerScore, aiScore].every(s => Number.isInteger(s) && s >= 0)
      || playerScore === aiScore) return league;
  } else if (!action.simulate || action.playoff) return league;

  const index = bracket.stages.length - 1;
  const stage = bracket.stages[index].map(series => {
    if (series.winner) return series;
    const scores = series.ids.includes(PLAYER_TEAM_ID)
      ? (series.ids[0] === PLAYER_TEAM_ID ? [playerScore, aiScore] : [aiScore, playerScore])
      : computerGame(series, action.seasonNumber, bracket.day);
    const won = scores[0] > scores[1] ? 0 : 1;
    const wins = [...series.wins];
    wins[won]++;
    const winner = wins[won] === rounds[index].wins ? series.ids[won] : null;
    return { ...series, wins, winner, games: [...series.games, scores] };
  });
  const mine = stage.find(s => s.ids.includes(PLAYER_TEAM_ID));
  const alive = mine && (!mine.winner || mine.winner === PLAYER_TEAM_ID);
  const deadline = alive ? (next ? monthLater(now) : bracket.deadline) : null;
  let updated = saveStage(league, stage, { deadline, day: bracket.day + 1 });
  // If we clinched early, finish the other series so our next opponent is ready.
  while (mine?.winner === PLAYER_TEAM_ID && !updated.playoffs.champion && updated.playoffs.stages.length === index + 1) {
    updated = advancePlayoffs({ ...profile, league: updated }, {
      simulate: true, seasonNumber: action.seasonNumber, leagueRound: updated.playoffs.day,
    }, now);
  }
  return updated;
}

function saveStage(league, stage, changes) {
  const bracket = league.playoffs;
  const stages = [...bracket.stages.slice(0, -1), stage];
  let champion = null;
  if (stage.every(s => s.winner)) {
    if (stage.length === 1) champion = stage[0].winner;
    else stages.push(pair(stage.map(s => s.winner)));
  }
  return { ...league, playoffs: { ...bracket, ...changes, stages, champion, deadline: champion ? null : changes.deadline } };
}

export function expirePlayoffs(profile, now = Date.now()) {
  const league = getLeague(profile);
  const bracket = league.playoffs;
  if (!bracket?.deadline || now < bracket.deadline || bracket.champion) return league;
  const stage = bracket.stages.at(-1).map(s => {
    if (s.winner || !s.ids.includes(PLAYER_TEAM_ID)) return s;
    return { ...s, winner: s.ids.find(id => id !== PLAYER_TEAM_ID), forfeit: true };
  });
  return saveStage(league, stage, { expired: true, deadline: null });
}
