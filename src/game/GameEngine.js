import { getGameInnings, getGameDifficulty } from './gameSettings.js';

// Game state machine
export const GAME_PHASES = {
  PRE_GAME: 'PRE_GAME',
  BATTING: 'BATTING',
  PITCH_INCOMING: 'PITCH_INCOMING',
  SWING_RESULT: 'SWING_RESULT',
  DID_YOU_KNOW: 'DID_YOU_KNOW',
  HALF_INNING_OVER: 'HALF_INNING_OVER',
  AI_BATTING: 'AI_BATTING',
  STUDY_BREAK: 'STUDY_BREAK',
  BONUS_ROUND: 'BONUS_ROUND',
  GAME_OVER: 'GAME_OVER',
};

export function createGameState(profile) {
  return {
    inning: 1,
    totalInnings: getGameInnings(profile),
    difficulty: getGameDifficulty(profile).id,
    isTopHalf: true,
    pitchesThrown: 0,
    outs: 0,
    strikes: 0,
    balls: 0,
    playerScore: 0,
    aiScore: 0,
    bases: [false, false, false],
    currentBatterIndex: 0,
    phase: GAME_PHASES.BATTING,
    lineup: profile.lineup.map((id) => profile.roster.find((p) => p.id === id)).filter(Boolean),
    studyBreakNumber: 0,
    coinsEarned: 0,
    studyBreakResults: [],
    pitchLocation: null,
    pitchType: null,
    lastPlayDescription: '',
    // Fireball powerups: earned when your defense strikes a batter out, spent
    // on defense to force a guaranteed strikeout. Seeded from the saved profile.
    fireballs: profile.fireballs || 0,
    diamondBatUses: profile.diamondBatUses || 0,
    // The CPU pitcher's fireballs — earned the same way, by striking YOU out.
    // Starts at zero every game; no strikeouts, no fireballs.
    cpuFireballs: 0,
    // Tokens: earned by answering 5 science questions correctly IN A ROW
    // (streak carries across study breaks within a game). 2 tokens = one free
    // player upgrade in My Team.
    tokenStreak: 0,
    tokensEarned: 0,
  };
}

// Each pitch type behaves differently so they feel distinct to hit:
// - speedMul: scales the pitch duration. <1 = faster (fastball), >1 = slower
//   (changeup floats in). The renderer multiplies the base duration by this.
// - breakX / breakY: how far the ball drifts sideways / drops as it nears the
//   plate, in zone-half units. Sliders break sideways, curveballs drop and
//   sweep, fastballs stay straight, changeups barely move.
export const PITCH_TYPES = {
  Fastball:  { speedMul: 0.68, breakX: 0.0,  breakY: 0.0 },
  Slider:    { speedMul: 0.95, breakX: 0.9,  breakY: 0.2 },
  Curveball: { speedMul: 1.15, breakX: 0.5,  breakY: 0.9 },
  Changeup:  { speedMul: 1.35, breakX: 0.0,  breakY: 0.2 },
};

export function generatePitch(aiDifficulty) {
  const types = Object.keys(PITCH_TYPES);
  const type = types[Math.floor(Math.random() * types.length)];
  const profile = PITCH_TYPES[type];

  // Location in strike zone coords: -1..1 means edges of zone, >1 means outside
  const baseX = (Math.random() - 0.5) * 2;
  const baseY = (Math.random() - 0.5) * 2;

  // Ball probability tempered so early games feel fair (more strikes = more chances to swing)
  const isBall = Math.random() < 0.18 + aiDifficulty * 0.02;

  // Break direction is randomized left/right so the same pitch type doesn't
  // always sweep the same way.
  const breakDir = Math.random() < 0.5 ? -1 : 1;

  return {
    type,
    x: isBall ? baseX * 1.6 : baseX * 0.75,
    y: isBall ? baseY * 1.6 : baseY * 0.75,
    // speed is a scalar 0..1 used to pick pitch duration in ms
    speed: Math.min(1, 0.25 + aiDifficulty * 0.07),
    isStrike: !isBall,
    // Per-type behavior, carried on the pitch so the renderer can use it.
    speedMul: profile.speedMul,
    breakX: profile.breakX * breakDir,
    breakY: profile.breakY,
  };
}

// The three pitches YOU can throw on defense. Reuses the same movement
// profiles the AI pitcher has, so pitches look the same both ways.
export const PLAYER_PITCH_TYPES = {
  'Slow Curve': PITCH_TYPES.Curveball,
  'Fastball': PITCH_TYPES.Fastball,
  'Slider': PITCH_TYPES.Slider,
};

// How the opponent batter reacts to YOUR pitch (interactive defense).
// target is where you placed the ball in zone coords: |x|,|y| <= 1 is in the
// strike zone, beyond is outside. The strategy the kid learns:
//   - paint the corners → whiffs and weak contact
//   - miss just off the zone → batters chase
//   - groove it middle-middle → get punished
export function calculateDefensePitchResult(typeKey, target, difficulty = 'easy') {
  const level = getGameDifficulty({ gameDifficulty: difficulty });
  const mods = {
    'Fastball': { whiff: 0.34, power: 1.2 },   // blows by them, but dangerous over the middle
    'Slider': { whiff: 0.44, power: 0.95 },    // best swing-and-miss pitch
    'Slow Curve': { whiff: 0.34, power: 0.7 }, // hard to square up — weak contact
  }[typeKey] || { whiff: 0.34, power: 1.0 };

  const inZone = Math.abs(target.x) <= 1 && Math.abs(target.y) <= 1;

  if (!inZone) {
    // Outside the zone: will the batter chase? More likely just off the edge.
    const past = Math.max(Math.abs(target.x), Math.abs(target.y)) - 1;
    const chaseChance = Math.max(0.05, 0.5 - past * 0.55);
    if (Math.random() < chaseChance) {
      return Math.random() < 0.65
        ? { kind: 'strike-swinging', description: 'Chased it — swing and a miss!' }
        : { kind: 'foul', description: 'Chased it and fouled it off.' };
    }
    return { kind: 'ball', description: 'The batter takes it. Ball.' };
  }

  // In the zone. Batters occasionally freeze looking.
  if (Math.random() < 0.10 * level.opponentWhiff) {
    return { kind: 'strike-looking', description: 'Right in there — strike looking!' };
  }

  // 0 = middle-middle meatball, 1 = painted on the edge
  const edge = Math.min(1, Math.hypot(target.x, target.y));
  const whiffChance = mods.whiff * (0.45 + 0.85 * edge) * level.opponentWhiff;
  if (Math.random() < whiffChance) {
    return { kind: 'strike-swinging', description: 'Swing and a miss!' };
  }

  // Contact. Edge pitches produce weak contact; middle pitches get crushed.
  const quality = (1 - edge * 0.65) * mods.power * (0.4 + Math.random() * 0.6) * level.opponentPower;
  const roll = Math.random();
  if (roll < 0.22) return { kind: 'foul', description: 'Fouled off.' };
  if (quality > 0.62) return { kind: 'homerun', description: 'CRUSHED — home run. That one caught too much plate!' };
  if (quality > 0.48) return { kind: 'double', description: 'Ripped into the gap — double.' };
  if (quality > 0.34) return { kind: 'single', description: 'Base hit through the infield.' };
  return Math.random() < 0.55
    ? { kind: 'groundout', description: 'Weak grounder — out!' }
    : { kind: 'flyout', description: 'Easy fly ball — caught!' };
}

// Map team strength to pitch duration in ms (lower = faster = harder).
// speedMul (from the pitch type) scales it: fastballs come quicker, changeups
// float in slower.
export function pitchDurationMs(teamAvg, speedMul = 1, difficulty = 'easy') {
  // Starts slow (~2400ms) at avg 3, ramps to ~1200ms at avg 9 — gentler curve
  const clamped = Math.max(2, Math.min(10, teamAvg));
  const base = 2400 - (clamped - 3) * 200;
  return Math.round(base * speedMul * getGameDifficulty({ gameDifficulty: difficulty }).pitchSpeed);
}

export const MIXED_LIMIT = 50;
const pitchLimits = { Fastball: 25, Slider: 30, 'Slow Curve': 40 };

export function pitchLimit(game, selected) {
  return game.mixedAfter != null ? MIXED_LIMIT : pitchLimits[game.firstPitch ?? selected];
}

export function spendJuice(game, type) {
  const kind = type === 'Fireball' ? 'Fastball' : type;
  if (!pitchLimits[kind] || !pitcherJuice(game) || (type === 'Fireball' && !game.fireballs)) return game;
  const count = game.pitchesThrown ?? 0;
  const firstPitch = game.firstPitch ?? kind;
  return {
    ...game, firstPitch, pitchesThrown: count + 1,
    mixedAfter: game.mixedAfter ?? (kind !== firstPitch ? count : null),
    fireballs: type === 'Fireball' ? game.fireballs - 1 : game.fireballs,
  };
}

export function currentPitcher(game) {
  return game.lineup.find(p => p.id === game.pitcherId)
    || game.lineup.find(p => p.position === 'P') || game.lineup[0];
}

export function reliefPitchers(game) {
  const others = game.lineup.filter(p => p.id !== currentPitcher(game)?.id);
  const fresh = others.filter(p => !game.tiredPitchers?.includes(p.id));
  // If the whole roster pitched, the longest-rested teammate can return.
  return fresh.length ? fresh : others.filter(p => p.id === game.tiredPitchers?.[0]);
}

export function changePitcher(game, id) {
  if (game.phase !== GAME_PHASES.AI_BATTING || game.outs >= 3 || pitcherJuice(game)
    || !reliefPitchers(game).some(p => p.id === id)) return game;
  const rested = (game.tiredPitchers || []).filter(playerId => playerId !== id);
  return { ...game, pitcherId: id, pitchesThrown: 0, firstPitch: null, mixedAfter: null,
    tiredPitchers: [...rested, currentPitcher(game).id] };
}

export function pitcherJuice(game) {
  const count = game.pitchesThrown ?? 0;
  if (!count) return 1;
  const limit = pitchLimits[game.firstPitch];
  if (game.mixedAfter == null) return Math.max(0, (limit - count) / limit);
  // Spread the remaining Juice over the rest of the 50 pitches without a refill.
  const atSwitch = (limit - game.mixedAfter) / limit;
  return atSwitch * Math.max(0, MIXED_LIMIT - count) / (MIXED_LIMIT - game.mixedAfter);
}

export function defensePitchDuration(game, speedMul) {
  const remaining = pitcherJuice(game);
  if (!remaining) return null;
  // Start at normal speed and approach 60% as the bar empties.
  const speed = 0.6 + 0.4 * remaining;
  return pitchDurationMs(6, speedMul) / speed;
}

// Swing type modifiers
// - normal: baseline
// - power: bigger payoff, more miss risk
// - bunt: fixed 75% chance of a single, regardless of timing or batting skill
// - half: safer (no swinging strike on close pitches), less power
const SWING_PROFILES = {
  normal: { contactMul: 1.0, powerMul: 1.0, missMul: 1.0, label: 'Normal' },
  power:  { contactMul: 0.8, powerMul: 1.6, missMul: 1.4, label: 'Power' },
  half:   { contactMul: 1.1, powerMul: 0.6, missMul: 0.6, label: 'Half Swing' },
};

export function calculateSwingResult(timing, pitch, batter, swingType = 'normal') {
  // Keep bunting forgiving: every attempt has the same chance to connect.
  if (swingType === 'bunt') {
    return Math.random() < 0.75
      ? { type: 'single', description: 'Bunt single!', bases: 1 }
      : { type: 'miss', description: 'Missed the bunt!' };
  }

  // timing: 0 = perfect, 1 = worst
  const profile = SWING_PROFILES[swingType] || SWING_PROFILES.normal;

  // Pitch in zone? Distance from zone center (0,0)
  const pitchDist = Math.sqrt(pitch.x * pitch.x + pitch.y * pitch.y);

  // Chasing a ball outside the zone increases miss chance (gentler than before)
  const chasePenalty = Math.max(0, pitchDist - 1) * 0.25;
  const effectiveTiming = Math.min(1, timing + chasePenalty);

  // Contact chance: floor of 0.4 so even bad batters aren't hopeless
  const rawContact = (0.45 + batter.batting / 14) * (1 - effectiveTiming * 0.6) * profile.contactMul;
  const contactChance = Math.max(0.4, Math.min(0.98, rawContact));

  // Only the truly awful swings whiff completely
  if (effectiveTiming > 0.92 * profile.missMul || Math.random() > contactChance) {
    return { type: 'miss', description: 'Swing and a miss!' };
  }

  // Rough timing → mostly fouls (which keep the at-bat alive) instead of outs
  if (effectiveTiming > 0.65) {
    return Math.random() < 0.75
      ? { type: 'foul', description: 'Foul ball!' }
      : { type: 'groundout', description: 'Grounder... out!', isOut: true };
  }

  const quality = (1 - effectiveTiming) * (batter.batting / 10) * profile.powerMul;
  const roll = Math.random();

  // Extra-base hits are way easier now — kid-friendly tuning. Lowered the
  // quality thresholds (so decent swings qualify for big hits) AND raised
  // the roll chances (so qualifying actually pays off).
  if (quality > 0.5 && roll < 0.55) {
    return { type: 'homerun', description: 'HOME RUN!', bases: 4 };
  }
  if (quality > 0.4 && roll < 0.55) {
    return { type: 'triple', description: 'Triple! To the wall!', bases: 3 };
  }
  if (quality > 0.25 && roll < 0.65) {
    return { type: 'double', description: 'Double! In the gap!', bases: 2 };
  }
  if (roll < 0.85) {
    return { type: 'single', description: 'Base hit!', bases: 1 };
  }
  if (roll < 0.93) {
    return { type: 'flyout', description: 'Fly ball... caught! Out!', isOut: true };
  }
  return { type: 'groundout', description: 'Grounder... thrown out!', isOut: true };
}

// Resolve the power-up before animation, scoring, or runner advancement.
export function resolveBattingSwing(timing, pitch, batter, swingType, diamondBatUses, equipped) {
  const result = calculateSwingResult(timing, pitch, batter, swingType);
  const usedDiamondBat = equipped && diamondBatUses > 0;
  if (usedDiamondBat) {
    return {
      result: result.type === 'miss' || result.type === 'foul'
        ? result
        : { type: 'homerun', description: 'DIAMOND BAT HOME RUN!', bases: 4 },
      diamondBatUses: diamondBatUses - 1,
      usedDiamondBat: true,
    };
  }
  const earnedDiamondBat = result.type === 'homerun';
  return {
    result: earnedDiamondBat
      ? { ...result, description: 'HOME RUN! Diamond Bat earned — 2 uses!' }
      : result,
    diamondBatUses: earnedDiamondBat ? 2 : diamondBatUses,
    usedDiamondBat: false,
  };
}

export function advanceRunners(bases, hitBases) {
  let runs = 0;
  const newBases = [false, false, false];

  if (hitBases === 4) {
    runs = 1 + bases.filter(Boolean).length;
    return { newBases, runs };
  }

  for (let i = 2; i >= 0; i--) {
    if (bases[i]) {
      const newPos = i + hitBases;
      if (newPos >= 3) runs++;
      else newBases[newPos] = true;
    }
  }

  if (hitBases > 0 && hitBases < 4) {
    newBases[hitBases - 1] = true;
  }

  return { newBases, runs };
}

// Step-by-step AI half-inning so kids can SEE defense happening.
// Returns an ordered list of plays that will be stepped through one tap at a time.
export function simulateAIHalfInningSteps(playerTeamAvg) {
  const difficulty = Math.max(1, playerTeamAvg - 1);
  const steps = [];
  let outs = 0;
  let bases = [false, false, false];
  let runs = 0;
  let runsThisInning = 0;
  let batter = 1;

  while (outs < 3 && steps.length < 12) {
    const roll = Math.random();
    let play;

    if (roll < 0.08 + difficulty * 0.015) {
      // Home run
      const r = 1 + bases.filter(Boolean).length;
      runs = r;
      runsThisInning += r;
      bases = [false, false, false];
      play = { description: `Batter ${batter}: HOME RUN! ${r} run${r > 1 ? 's' : ''} score.`, kind: 'hr' };
    } else if (roll < 0.18 + difficulty * 0.02) {
      // Extra-base hit (double)
      const { newBases, runs: r } = advanceRunners(bases, 2);
      bases = newBases;
      bases[1] = true; // batter to second
      runs = r;
      runsThisInning += r;
      play = { description: `Batter ${batter}: Double into the gap.${r ? ` ${r} scored.` : ''}`, kind: 'hit' };
    } else if (roll < 0.35 + difficulty * 0.02) {
      // Single
      const { newBases, runs: r } = advanceRunners(bases, 1);
      bases = newBases;
      runs = r;
      runsThisInning += r;
      play = { description: `Batter ${batter}: Line-drive single.${r ? ` ${r} scored.` : ''}`, kind: 'hit' };
    } else if (roll < 0.45) {
      // Walk
      const { newBases } = advanceRunners(bases, 1);
      bases = newBases;
      runs = 0;
      play = { description: `Batter ${batter}: Walk.`, kind: 'walk' };
    } else if (roll < 0.72) {
      outs++;
      runs = 0;
      play = { description: `Batter ${batter}: Grounded out.`, kind: 'out' };
    } else if (roll < 0.92) {
      outs++;
      runs = 0;
      play = { description: `Batter ${batter}: Fly ball, caught.`, kind: 'out' };
    } else {
      outs++;
      runs = 0;
      play = { description: `Batter ${batter}: Strikeout!`, kind: 'K' };
    }

    steps.push({
      ...play,
      runs,
      outs,
      bases: [...bases],
    });
    batter++;
  }

  // Force at least 3 outs
  while (outs < 3) {
    outs++;
    steps.push({
      description: `Batter ${batter}: Routine out.`,
      kind: 'out',
      runs: 0,
      outs,
      bases,
    });
    batter++;
  }

  return { steps, totalRuns: runsThisInning };
}

export function checkMercyRule(playerScore, aiScore) {
  return Math.abs(playerScore - aiScore) >= 7;
}

export function getPostStudyPhase(game, correctCount) {
  const lastInning = game.inning >= game.totalInnings;
  if (lastInning && game.playoff && game.playerScore === game.aiScore) return GAME_PHASES.BATTING;
  if (lastInning && correctCount >= 4) return GAME_PHASES.BONUS_ROUND;
  if (lastInning || checkMercyRule(game.playerScore, game.aiScore)) return GAME_PHASES.GAME_OVER;
  return GAME_PHASES.BATTING;
}

export function getTeamAverage(roster) {
  if (!roster.length) return 3;
  const total = roster.reduce((sum, p) => sum + p.batting + p.fielding + p.speed, 0);
  return total / (roster.length * 3);
}
