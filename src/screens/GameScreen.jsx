import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  GAME_PHASES,
  createGameState,
  getPostStudyPhase,
  generatePitch,
  pitchDurationMs,
  defensePitchDuration,
  pitcherJuice,
  pitchLimit,
  spendJuice,
  currentPitcher,
  reliefPitchers,
  changePitcher,
  resolveBattingSwing,
  advanceRunners,
  checkMercyRule,
  getTeamAverage,
  PLAYER_PITCH_TYPES,
  calculateDefensePitchResult,
} from '../game/GameEngine';
import StudyBreak from './StudyBreak';
import DidYouKnowCard from './DidYouKnowCard';
import WinFireworks from './WinFireworks';
import { drawNightAtmosphere, drawNightStadium } from '../game/nightStadium';
import { drawSnow, winterBackdrop } from '../game/christmasStadium';
import { getPitcherPose } from '../game/pitcherPose';
import { getNextLeagueGame } from '../game/league';
import { getGameDifficulty, swingTiming } from '../game/gameSettings';
import { getStudyTokenProgress } from '../game/studyTokens';
import StudyTokenStatus from './StudyTokenStatus';
import scienceQuestions from '../data/questions/science-4th.json';

// Canvas internal drawing size
const CW = 800;
const CH = 500;
const HIT_POINTS = { single: 10, double: 20, triple: 30, homerun: 60 };

// Scene anchor points - CATCHER CAM PERSPECTIVE
// Camera sits behind home plate looking toward center field.
// Depth axis: far (small, high on screen) -> near (big, low on screen)
const MOUND = { x: 400, y: 270 };        // pitcher's mound, centered in middle distance
const PITCHER_SCALE = 0.78; // About one head shorter, anchored at his cleats.
const PITCHER_DRAW_FEET_Y = MOUND.y + 12; // Cleats after shortening the legs.
const PITCHER_FEET_Y = MOUND.y + 32; // Ten pixels closer to the batter.
const PITCH_RELEASE = {
  x: MOUND.x + 17 * PITCHER_SCALE,
  y: PITCHER_FEET_Y + (MOUND.y - 37 - PITCHER_DRAW_FEET_Y) * PITCHER_SCALE,
};
const PLATE = { x: 400, y: 475 };        // home plate, bottom center foreground
const BATTER = { x: 250, y: 460 };       // right-handed batter, LEFT batter's box; feet centered inside the chalk box (x∈[160,340], y∈[430,490])
const ZONE = { cx: 400, cy: 405, w: 70, h: 48 }; // strike zone — shorter box, lifted above home plate

// Fielder home positions. Used both for drawing the idle fielders and for
// animating them to chase a hit ball (and slide back home after).
const SHORTSTOP_HOME = { x: 230, y: 245 };
const SECOND_BASE_HOME = { x: 570, y: 245 };
const THIRD_BASE_HOME = { x: 130, y: 320 };  // 3rd baseman — left foul-line side, deeper in field (was 380, too close to batter)
const FIRST_BASE_HOME = { x: 670, y: 320 };  // 1st baseman — right foul-line side, deeper in field (was 380, too close to batter)
const FIELDER_SCALE = 0.75;

// Base positions on the field, where runners stand when on base AND where
// the white base bags are drawn. game.bases is [1st, 2nd, 3rd] — same order.
const BASE_POSITIONS = [
  { x: 758, y: 275, scale: 0.55 },  // Just inside the painted first-base bag.
  { x: 400, y: 295, scale: 0.7 },  // 2nd base — behind the mound
  { x: 245, y: 340, scale: 0.7 },  // 3rd base — left side of infield, deeper than batter
];

const SWING_TYPES = [
  { id: 'normal', label: 'Swing', color: '#3498db' },
  { id: 'power', label: 'Power', color: '#e67e22' },
  { id: 'bunt', label: 'Bunt', color: '#16a085' },
  { id: 'half', label: 'Half', color: '#8e44ad' },
];

// Your pitch choices on defense — same button row, swapped labels.
const PITCH_SEL_TYPES = [
  { id: 'Slow Curve', label: 'Slow Curve', color: '#16a085' },
  { id: 'Fastball', label: 'Fastball', color: '#e67e22' },
  { id: 'Slider', label: 'Slider', color: '#8e44ad' },
];

// Opponent batters wear red so the kid instantly knows who's up.
const OPP_COLOR = '#c0392b';
// Your runners match the blue batter sprite, even for a red club color.
const PLAYER_RUNNER_COLOR = '#2456a8';

function getRandomFact() {
  const facts = scienceQuestions.didYouKnow;
  return facts[Math.floor(Math.random() * facts.length)];
}

function getStudyQuestions(count = 5) {
  const pool = [...scienceQuestions.questions];
  const selected = [];
  while (selected.length < count && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    selected.push(pool.splice(idx, 1)[0]);
  }
  return selected;
}

// ---- Drawing helpers ----

// Outline color used consistently across characters for the "bold-line cartoon" look
const INK = '#1a1a1a';
const INK_WIDTH = 2.5;

function darken(hex, amount = 0.3) {
  if (!hex) return '#555';
  const c = hex.replace('#', '');
  if (c.length !== 6) return hex;
  const r = Math.max(0, Math.round(parseInt(c.substr(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(c.substr(2, 2), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(c.substr(4, 2), 16) * (1 - amount)));
  return `rgb(${r}, ${g}, ${b})`;
}

function lighten(hex, amount = 0.25) {
  if (!hex) return '#aaa';
  const c = hex.replace('#', '');
  if (c.length !== 6) return hex;
  const r = Math.min(255, Math.round(parseInt(c.substr(0, 2), 16) + (255 - parseInt(c.substr(0, 2), 16)) * amount));
  const g = Math.min(255, Math.round(parseInt(c.substr(2, 2), 16) + (255 - parseInt(c.substr(2, 2), 16)) * amount));
  const b = Math.min(255, Math.round(parseInt(c.substr(4, 2), 16) + (255 - parseInt(c.substr(4, 2), 16)) * amount));
  return `rgb(${r}, ${g}, ${b})`;
}

function inkStroke(ctx, width = INK_WIDTH) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

function outlinedCircle(ctx, x, y, r, fillColor, strokeWidth = INK_WIDTH) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fillColor;
  ctx.fill();
  inkStroke(ctx, strokeWidth);
}

function outlinedRect(ctx, x, y, w, h, fillColor, strokeWidth = INK_WIDTH) {
  ctx.fillStyle = fillColor;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = INK;
  ctx.lineWidth = strokeWidth;
  ctx.strokeRect(x, y, w, h);
}

function outlinedPath(ctx, drawPath, fillColor, strokeWidth = INK_WIDTH) {
  ctx.beginPath();
  drawPath(ctx);
  ctx.fillStyle = fillColor;
  ctx.fill();
  inkStroke(ctx, strokeWidth);
}

// ---- Drawing ----

function drawSky(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, CH * 0.6);
  grad.addColorStop(0, '#7CC6FF');
  grad.addColorStop(1, '#C8ECFF');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CW, CH * 0.6);
  // Clouds
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  [[120, 70, 55], [380, 55, 45], [640, 90, 60]].forEach(([x, y, r]) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.arc(x + r * 0.7, y + 4, r * 0.8, 0, Math.PI * 2);
    ctx.arc(x - r * 0.7, y + 6, r * 0.7, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawOutfield(ctx) {
  // Stadium wraps behind the field. Curved wall reads as "we're inside a stadium"
  // rather than "we're in a 2D level." Higher on the sides, dips in the center
  // where the camera's axis meets center field.

  // Upper-deck shadow (pitched roofline that curves toward center)
  ctx.fillStyle = '#2a3447';
  ctx.beginPath();
  ctx.moveTo(0, 140);
  ctx.quadraticCurveTo(CW / 2, 200, CW, 140);
  ctx.lineTo(CW, 185);
  ctx.quadraticCurveTo(CW / 2, 240, 0, 185);
  ctx.closePath();
  ctx.fill();

  // Light tower dots across roofline
  ctx.fillStyle = '#f1c40f';
  [80, 220, 360, 500, 640, 720].forEach((tx) => {
    const ty = 155 + Math.abs((tx - CW / 2)) * -0.05 + 20;
    ctx.beginPath();
    ctx.arc(tx, ty, 2.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // (The big jumbotron scoreboard is drawn separately by drawJumbotron so it
  // can read live game state — see the render loop.)

  // Bleacher crowd band - curved to match the wraparound feel
  // Draw as a band that dips in the middle
  ctx.fillStyle = '#7a6a55';
  ctx.beginPath();
  ctx.moveTo(0, 195);
  ctx.quadraticCurveTo(CW / 2, 230, CW, 195);
  ctx.lineTo(CW, 225);
  ctx.quadraticCurveTo(CW / 2, 260, 0, 225);
  ctx.closePath();
  ctx.fill();

  // Crowd speckle (deterministic positions so they don't flicker between frames)
  const crowdColors = ['#e74c3c', '#3498db', '#f1c40f', '#ecf0f1', '#9b59b6', '#27ae60'];
  for (let i = 0; i < 220; i++) {
    const tx = (i * 37) % CW;
    const centerOffset = (tx - CW / 2);
    const curveDip = 30 - Math.abs(centerOffset * 0.05);
    const ty = 205 + (i * 13) % 25 - curveDip * 0.3;
    ctx.fillStyle = crowdColors[i % crowdColors.length];
    ctx.fillRect(tx, ty, 2.5, 2.5);
  }

  // Outfield wall (green, curved - higher edges, lower center)
  ctx.fillStyle = '#2e7d32';
  ctx.beginPath();
  ctx.moveTo(0, 230);
  ctx.quadraticCurveTo(CW / 2, 265, CW, 230);
  ctx.lineTo(CW, 270);
  ctx.quadraticCurveTo(CW / 2, 305, 0, 270);
  ctx.closePath();
  ctx.fill();

  // Yellow padded top rail on the wall
  ctx.fillStyle = '#f1c40f';
  ctx.beginPath();
  ctx.moveTo(0, 230);
  ctx.quadraticCurveTo(CW / 2, 265, CW, 230);
  ctx.lineTo(CW, 234);
  ctx.quadraticCurveTo(CW / 2, 269, 0, 234);
  ctx.closePath();
  ctx.fill();

  // Outfield grass - fills from wall down, gets brighter toward foreground
  const grad = ctx.createLinearGradient(0, 270, 0, CH);
  grad.addColorStop(0, '#4FA53A');       // darker far
  grad.addColorStop(0.5, '#5DBB4A');     // mid
  grad.addColorStop(1, '#6DCF52');       // brighter near
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 270);
  ctx.quadraticCurveTo(CW / 2, 305, CW, 270);
  ctx.lineTo(CW, CH);
  ctx.lineTo(0, CH);
  ctx.closePath();
  ctx.fill();

  // Mowed grass stripes - curve slightly to follow the field (perspective cue)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let i = 0; i < 7; i++) {
    if (i % 2 === 0) continue;
    const stripeY = 285 + i * 28;
    ctx.beginPath();
    ctx.moveTo(0, stripeY);
    ctx.quadraticCurveTo(CW / 2, stripeY + 15, CW, stripeY);
    ctx.lineTo(CW, stripeY + 16);
    ctx.quadraticCurveTo(CW / 2, stripeY + 31, 0, stripeY + 16);
    ctx.closePath();
    ctx.fill();
  }
}

// Big stadium jumbotron mounted above the outfield wall. Shows live game
// state — scores, inning, balls/strikes/outs count, and base runners — so the
// player can read the whole situation at a glance. Replaces the tiny corner
// diamond that used to get hidden behind the clouds.
function drawJumbotron(ctx, game, teamNameShort) {
  // Panel geometry — wide, centered, sitting above the green outfield wall.
  const pw = 340;          // panel width
  const ph = 104;          // panel height
  const px = CW / 2 - pw / 2;
  const py = 96;
  const pad = 18;          // inner padding from panel edges

  ctx.save();

  // ---- Support struts (so it reads as "mounted on the wall") ----
  ctx.fillStyle = '#2a2f38';
  ctx.fillRect(px + 40, py + ph, 10, 30);
  ctx.fillRect(px + pw - 50, py + ph, 10, 30);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 40, py + ph, 10, 30);
  ctx.strokeRect(px + pw - 50, py + ph, 10, 30);

  // ---- Outer frame ----
  ctx.fillStyle = '#11151c';
  ctx.fillRect(px - 5, py - 5, pw + 10, ph + 10);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeRect(px - 5, py - 5, pw + 10, ph + 10);

  // ---- LED screen background ----
  ctx.fillStyle = '#0a0d12';
  ctx.fillRect(px, py, pw, ph);
  // Faint scanline texture for the "LED screen" feel
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let sy = py + 2; sy < py + ph; sy += 4) {
    ctx.fillRect(px, sy, pw, 1);
  }

  // ---- Helpers ----
  const amber = '#FFB627';
  const green = '#3DDC55';
  const red = '#FF5050';
  const dim = 'rgba(255,255,255,0.18)';

  // ---- TOP ROW: team names + scores ----
  // Layout: [HOME label .... score]  |  [OPP label .... score]
  // Two equal halves split at the panel's vertical centerline. Labels are
  // left-aligned at the half's inner edge; scores are right-aligned at the
  // half's outer edge, with padding so nothing touches the frame.
  //
  // Team-name abbreviation: real scoreboards use the team nickname, not the
  // city. "Blue Jays" → "JAYS", "Red Sox" → "SOX". For multi-word names take
  // the last word; for a single word, keep it (truncated only if very long).
  const rawName = (teamNameShort || 'HOME').trim();
  const words = rawName.split(/\s+/);
  const homeLabel = (words.length > 1 ? words[words.length - 1] : words[0])
    .toUpperCase()
    .substring(0, 8);
  const rowY = py + 21;
  const midX = px + pw / 2;

  ctx.textBaseline = 'middle';

  // Home (player) — label on the far left, score just left of centerline
  ctx.textAlign = 'left';
  ctx.fillStyle = amber;
  ctx.font = 'bold 14px Fredoka, sans-serif';
  ctx.fillText(homeLabel, px + pad, rowY);
  ctx.textAlign = 'right';
  ctx.font = 'bold 22px Fredoka, sans-serif';
  ctx.fillStyle = green;
  ctx.fillText(String(game.playerScore), midX - 14, rowY);

  // Away (opponent) — label just right of centerline, score on the far right
  ctx.textAlign = 'left';
  ctx.fillStyle = amber;
  ctx.font = 'bold 14px Fredoka, sans-serif';
  ctx.fillText((game.opponentName || 'OPP').split(' ').at(-1).toUpperCase().slice(0, 8), midX + 14, rowY);
  ctx.textAlign = 'right';
  ctx.font = 'bold 22px Fredoka, sans-serif';
  ctx.fillStyle = green;
  ctx.fillText(String(game.aiScore), px + pw - pad, rowY);

  // Center divider between the two team halves
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(midX, py + 6);
  ctx.lineTo(midX, py + 34);
  ctx.stroke();

  // Horizontal divider under the score row
  ctx.beginPath();
  ctx.moveTo(px + 10, py + 38);
  ctx.lineTo(px + pw - 10, py + 38);
  ctx.stroke();

  // ---- MIDDLE: inning indicator (centered) ----
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px Fredoka, sans-serif';
  const halfArrow = game.isTopHalf ? '▲' : '▼';  // ▲ top / ▼ bottom
  ctx.fillText(`${halfArrow} INNING ${game.inning} / ${game.totalInnings}`, CW / 2, py + 50);

  // ---- BOTTOM-LEFT: B / S / O count as LED dot rows ----
  const countX = px + pad;
  let countRowY = py + 60;
  const drawDotRow = (label, filled, total, onColor) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = amber;
    ctx.font = 'bold 11px Fredoka, sans-serif';
    ctx.fillText(label, countX, countRowY);
    for (let i = 0; i < total; i++) {
      ctx.beginPath();
      ctx.arc(countX + 20 + i * 13, countRowY, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = i < filled ? onColor : dim;
      ctx.fill();
    }
    countRowY += 14;
  };
  drawDotRow('B', game.balls, 4, green);
  drawDotRow('S', game.strikes, 3, amber);
  drawDotRow('O', game.outs, 3, red);

  // ---- BOTTOM-RIGHT: base runners diamond ----
  // Pulled in from the right edge with enough room for the rotated base
  // squares (~7px past the diamond half-size) so nothing clips the frame.
  const ds = 15;  // diamond half-size
  const dCx = px + pw - pad - ds - 8;
  const dCy = py + 74;
  // base positions: [1st, 2nd, 3rd]
  const basePts = [
    [dCx + ds, dCy],       // 1st (right)
    [dCx, dCy - ds],       // 2nd (top)
    [dCx - ds, dCy],       // 3rd (left)
  ];
  // home plate marker (small, just a reference point)
  ctx.fillStyle = dim;
  ctx.beginPath();
  ctx.arc(dCx, dCy + ds, 3, 0, Math.PI * 2);
  ctx.fill();
  // base squares — rotated 45° so they read as diamonds
  for (let i = 0; i < 3; i++) {
    const [bx, by] = basePts[i];
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = game.bases[i] ? green : dim;
    ctx.fillRect(-5, -5, 10, 10);
    ctx.strokeStyle = game.bases[i] ? '#fff' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-5, -5, 10, 10);
    ctx.restore();
  }

  ctx.restore();
}

// Live scoreboard drawn ONTO the painted stadium image's dark jumbotron
// screen (the image replaced the old code-drawn jumbotron, which took the
// game info with it). Screen bounds were measured from stadium.png pixels
// (dark block x 650-980, y 510-762 in the 2752x1536 source) and scaled to
// the 800x500 canvas. Compact layout: score row, then outs + bases.
function drawImageScoreboard(ctx, game, teamNameShort) {
  const sx = 189, sy = 166, sw = 96, sh = 82;   // screen rect on canvas
  const amber = '#FFB627';
  const green = '#3DDC55';
  const red = '#FF5050';
  const dim = 'rgba(255,255,255,0.22)';

  ctx.save();

  // Re-darken the screen slightly so text pops even if the image's screen
  // has lighter pixels or JPEG noise.
  ctx.fillStyle = 'rgba(5, 8, 14, 0.75)';
  ctx.fillRect(sx, sy, sw, sh);

  const cx = sx + sw / 2;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  // ---- Team labels (tiny, amber) ----
  const rawName = (teamNameShort || 'HOME').trim();
  const words = rawName.split(/\s+/);
  const homeLabel = (words.length > 1 ? words[words.length - 1] : words[0])
    .toUpperCase()
    .substring(0, 5);
  ctx.fillStyle = amber;
  ctx.font = 'bold 9px Fredoka, sans-serif';
  ctx.fillText(homeLabel, sx + sw * 0.28, sy + 12);
  ctx.fillText((game.opponentName || 'OPP').split(' ').at(-1).toUpperCase().slice(0, 5), sx + sw * 0.72, sy + 12);

  // ---- Score (big, green) ----
  ctx.fillStyle = green;
  ctx.font = 'bold 20px Fredoka, sans-serif';
  ctx.fillText(`${game.playerScore} - ${game.aiScore}`, cx, sy + 30);
  ctx.font = 'bold 9px Fredoka, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(`${game.isTopHalf ? '▲' : '▼'} ${game.inning} / ${game.totalInnings}`, sx + 33, sy + 47);

  // ---- Outs (bottom-left): label + 3 LED dots ----
  const outsY = sy + sh - 18;
  ctx.textAlign = 'left';
  ctx.fillStyle = amber;
  ctx.font = 'bold 10px Fredoka, sans-serif';
  ctx.fillText('OUT', sx + 7, outsY);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(sx + 34 + i * 12, outsY, 4, 0, Math.PI * 2);
    ctx.fillStyle = i < game.outs ? red : dim;
    ctx.fill();
  }

  // ---- Bases (bottom-right): mini diamond, lit green when occupied ----
  const ds = 8;                       // diamond half-size
  const dCx = sx + sw - 17;
  const dCy = sy + sh - 22;
  const basePts = [
    [dCx + ds, dCy],       // 1st (right)
    [dCx, dCy - ds],       // 2nd (top)
    [dCx - ds, dCy],       // 3rd (left)
  ];
  for (let i = 0; i < 3; i++) {
    const [bx, by] = basePts[i];
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = game.bases[i] ? green : dim;
    ctx.fillRect(-4, -4, 8, 8);
    ctx.strokeStyle = game.bases[i] ? '#fff' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-4, -4, 8, 8);
    ctx.restore();
  }

  ctx.restore();
}

function drawInfield(ctx) {
  // Infield dirt - big foreground wedge that fans out toward the camera (lower = wider)
  ctx.fillStyle = '#D2A06B';
  ctx.beginPath();
  ctx.moveTo(260, 305);                    // far-left edge near outfield
  ctx.quadraticCurveTo(400, 340, 540, 305); // arc across back of infield
  ctx.lineTo(760, CH);                      // bottom-right corner (close to camera)
  ctx.lineTo(40, CH);                       // bottom-left corner
  ctx.closePath();
  ctx.fill();

  // Foul lines - chalk lines converging toward home plate = perspective cues
  ctx.strokeStyle = '#F5F1E8';
  ctx.lineWidth = 3;
  // Third-base line (from plate to left outfield)
  ctx.beginPath();
  ctx.moveTo(PLATE.x - 10, PLATE.y - 4);
  ctx.lineTo(40, CH);
  ctx.stroke();
  // First-base line (from plate to right outfield) - obscured by batter later
  ctx.beginPath();
  ctx.moveTo(PLATE.x + 10, PLATE.y - 4);
  ctx.lineTo(760, CH);
  ctx.stroke();

  // Pitcher's mound - small because it's far (perspective)
  ctx.fillStyle = '#C08B5C';
  ctx.beginPath();
  ctx.ellipse(MOUND.x, MOUND.y + 18, 55, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  // Mound rubber (white strip on top)
  ctx.fillStyle = '#F5F1E8';
  ctx.fillRect(MOUND.x - 10, MOUND.y + 15, 20, 3);

  // Batter's box (chalk outline to the LEFT of home plate where right-handed batter stands)
  ctx.strokeStyle = 'rgba(245, 241, 232, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(160, 430);     // far-left corner of box
  ctx.lineTo(305, 430);     // far-right corner (closer to plate)
  ctx.lineTo(340, 490);     // near-right corner (perspective)
  ctx.lineTo(140, 490);     // near-left corner (perspective)
  ctx.closePath();
  ctx.stroke();

  // Home plate - pentagon, larger than before because it's close to camera
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(PLATE.x - 42, PLATE.y - 14);   // back-left corner
  ctx.lineTo(PLATE.x + 42, PLATE.y - 14);   // back-right corner
  ctx.lineTo(PLATE.x + 48, PLATE.y + 2);    // mid-right
  ctx.lineTo(PLATE.x, PLATE.y + 18);        // point toward camera
  ctx.lineTo(PLATE.x - 48, PLATE.y + 2);    // mid-left
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Base bags — only 2nd base is shown (1st/3rd removed per kid feedback).
  // Drawn here in the infield pass (after the pitcher) and widened so it reads
  // as a clear, bigger base up behind the mound.
  drawBag(ctx, BASE_POSITIONS[1].x, BASE_POSITIONS[1].y, 20, 7);  // 2nd base — on the dirt in front of the pitcher
}

// Draw a single base bag as a perspective-squashed diamond. Width is the
// horizontal half-size, height is the vertical half-size (smaller because of
// the catcher-cam angle — bases look like flat ovals more than squares).
function drawBag(ctx, cx, cy, w, h) {
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - h);          // top point
  ctx.lineTo(cx + w, cy);          // right point
  ctx.lineTo(cx, cy + h);          // bottom point
  ctx.lineTo(cx - w, cy);          // left point
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawStrikeZone(ctx) {
  // Strike zone is the vertical "box" floating above home plate where the ball
  // needs to pass through. In catcher cam it reads as a semi-transparent target
  // plane hovering in mid-scene.
  const x = ZONE.cx - ZONE.w / 2;
  const y = ZONE.cy - ZONE.h / 2;
  ctx.save();
  // Brighter fill so the target reads strong against the field
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(x, y, ZONE.w, ZONE.h);
  // Dark backing line first, then bold white on top = high contrast from any angle
  ctx.setLineDash([9, 5]);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.lineWidth = 6;
  ctx.strokeRect(x, y, ZONE.w, ZONE.h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 1)';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(x, y, ZONE.w, ZONE.h);
  // Bigger, bolder center crosshair
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(ZONE.cx - 11, ZONE.cy);
  ctx.lineTo(ZONE.cx + 11, ZONE.cy);
  ctx.moveTo(ZONE.cx, ZONE.cy - 11);
  ctx.lineTo(ZONE.cx, ZONE.cy + 11);
  ctx.stroke();
  ctx.restore();
}

function drawPitcher(ctx, { jersey = '#c0392b', hasBall, throwProgress }) {
  ctx.save();
  ctx.translate(MOUND.x, PITCHER_FEET_Y);
  ctx.scale(PITCHER_SCALE, PITCHER_SCALE);
  ctx.translate(-MOUND.x, -PITCHER_DRAW_FEET_Y);
  // Catcher-cam view: pitcher is SMALL (far away on the mound), facing the camera
  // head-on. We see his front, not his profile. Mid-windup pose: glove up,
  // throwing arm back.
  // Drawing coordinates; the transform above places his cleats on the mound.
  const x = MOUND.x;
  const y = MOUND.y - 14;
  const jerseyDark = darken(jersey, 0.35);
  const pants = '#F5F1E8';
  const skin = '#F2C8A0';

  // Shorter legs, planted stance, both facing the camera.
  // Right leg (from viewer's perspective)
  outlinedPath(ctx, (c) => {
    c.moveTo(x + 1, y + 4);
    c.lineTo(x + 9, y + 4);
    c.lineTo(x + 11, y + 24);
    c.lineTo(x + 3, y + 24);
    c.closePath();
  }, pants);
  outlinedRect(ctx, x + 1, y + 22, 12, 4, INK);

  // Left leg
  outlinedPath(ctx, (c) => {
    c.moveTo(x - 9, y + 4);
    c.lineTo(x - 1, y + 4);
    c.lineTo(x - 3, y + 24);
    c.lineTo(x - 11, y + 24);
    c.closePath();
  }, pants);
  outlinedRect(ctx, x - 13, y + 22, 12, 4, INK);

  // Belt
  outlinedRect(ctx, x - 11, y + 2, 22, 3, INK);

  // Torso (facing camera)
  outlinedPath(ctx, (c) => {
    c.moveTo(x - 12, y - 14);
    c.lineTo(x + 12, y - 14);
    c.lineTo(x + 11, y + 4);
    c.lineTo(x - 11, y + 4);
    c.closePath();
  }, jersey);
  // Shadow stripe down the left side (cel shading)
  ctx.fillStyle = jerseyDark;
  ctx.fillRect(x - 12, y - 14, 4, 18);

  // Glove arm (raised/out, glove in front of chest - mid-windup)
  outlinedPath(ctx, (c) => {
    c.moveTo(x - 12, y - 12);
    c.lineTo(x - 5, y - 14);
    c.lineTo(x - 2, y - 4);
    c.lineTo(x - 10, y - 2);
    c.closePath();
  }, jersey);
  // His right hand is on the viewer's left; it wears the small glove.
  outlinedCircle(ctx, x - 4, y - 4, 5, '#6b4a2b');
  outlinedCircle(ctx, x - 4, y - 4, 2, '#4e3420');

  // Throwing arm (cocked back - up and to the right from camera view)
  // Rotate forward as the ball leaves his left hand.
  ctx.save();
  ctx.translate(x + 10, y - 13);
  ctx.rotate(throwProgress * 1.45);
  ctx.translate(-(x + 10), -(y - 13));
  outlinedPath(ctx, (c) => {
    c.moveTo(x + 8, y - 14);
    c.lineTo(x + 14, y - 12);
    c.lineTo(x + 20, y - 22);
    c.lineTo(x + 14, y - 24);
    c.closePath();
  }, jersey);
  // Throwing hand (small circle - holding ball)
  outlinedCircle(ctx, x + 17, y - 23, 3, skin);
  if (hasBall) drawBall(ctx, x + 17, y - 23, 3.2);
  ctx.restore();

  // Head (facing camera)
  outlinedCircle(ctx, x, y - 22, 8, skin);

  // Cap (crown + brim, seen from the front)
  outlinedPath(ctx, (c) => {
    c.arc(x, y - 26, 8, Math.PI, Math.PI * 2);
    c.lineTo(x + 8, y - 23);
    c.lineTo(x - 8, y - 23);
    c.closePath();
  }, jersey);
  // Brim (front, wider than crown)
  outlinedRect(ctx, x - 10, y - 23, 20, 3, jerseyDark);

  // Simple face: two eye dots (bold-line cartoon style)
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x - 3, y - 20, 1.3, 0, Math.PI * 2);
  ctx.arc(x + 3, y - 20, 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Generic fielder — same proportions as the pitcher but in a "ready" stance
// (glove down by the waist instead of mid-windup). Used for the infielders
// (shortstop, second baseman) so the field looks populated. Same opponent
// jersey color so all defenders read as the same team.
//
// `scale` (default 1) shrinks the fielder for perspective — fielders that
// sit deeper in the field should be smaller than the pitcher.
function drawFielder(ctx, x, y, scale = 1) {
  if (scale !== 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.translate(-x, -y);
  }
  drawFielderBody(ctx, x, y);
  if (scale !== 1) {
    ctx.restore();
  }
}

function drawFielderBody(ctx, x, y) {
  const jersey = '#c0392b';              // opponent jersey (red)
  const jerseyDark = darken(jersey, 0.35);
  const pants = '#F5F1E8';
  const pantsDark = darken(pants, 0.2);
  const skin = '#F2C8A0';
  void pantsDark;  // (kept for visual parity with drawPitcher; not used here)

  // Legs (planted ready-stance, slightly wider than the pitcher's stance) —
  // longer legs so fielders look like real people, not torsos on cleats.
  outlinedPath(ctx, (c) => {
    c.moveTo(x + 2, y + 4);
    c.lineTo(x + 10, y + 4);
    c.lineTo(x + 12, y + 34);
    c.lineTo(x + 4, y + 34);
    c.closePath();
  }, pants);
  outlinedRect(ctx, x + 2, y + 32, 12, 4, INK);

  outlinedPath(ctx, (c) => {
    c.moveTo(x - 10, y + 4);
    c.lineTo(x - 2, y + 4);
    c.lineTo(x - 4, y + 34);
    c.lineTo(x - 12, y + 34);
    c.closePath();
  }, pants);
  outlinedRect(ctx, x - 14, y + 32, 12, 4, INK);

  // Belt
  outlinedRect(ctx, x - 11, y + 2, 22, 3, INK);

  // Torso (facing camera)
  outlinedPath(ctx, (c) => {
    c.moveTo(x - 12, y - 14);
    c.lineTo(x + 12, y - 14);
    c.lineTo(x + 11, y + 4);
    c.lineTo(x - 11, y + 4);
    c.closePath();
  }, jersey);
  // Side shadow
  ctx.fillStyle = jerseyDark;
  ctx.fillRect(x - 12, y - 14, 4, 18);

  // Glove arm — DOWN at the waist (ready position)
  outlinedPath(ctx, (c) => {
    c.moveTo(x - 12, y - 10);
    c.lineTo(x - 6, y - 10);
    c.lineTo(x - 8, y + 4);
    c.lineTo(x - 14, y + 4);
    c.closePath();
  }, jersey);
  // Glove down by the side
  outlinedCircle(ctx, x - 11, y + 6, 5, '#6b4a2b');
  outlinedCircle(ctx, x - 11, y + 6, 2, '#4e3420');

  // Throwing arm — DOWN at the side (ready, not cocked)
  outlinedPath(ctx, (c) => {
    c.moveTo(x + 6, y - 10);
    c.lineTo(x + 12, y - 10);
    c.lineTo(x + 14, y + 4);
    c.lineTo(x + 8, y + 4);
    c.closePath();
  }, jersey);
  // Throwing hand
  outlinedCircle(ctx, x + 11, y + 6, 2.5, skin);

  // Head
  outlinedCircle(ctx, x, y - 22, 8, skin);

  // Cap (crown + brim)
  outlinedPath(ctx, (c) => {
    c.arc(x, y - 26, 8, Math.PI, Math.PI * 2);
    c.lineTo(x + 8, y - 23);
    c.lineTo(x - 8, y - 23);
    c.closePath();
  }, jersey);
  outlinedRect(ctx, x - 10, y - 23, 20, 3, jerseyDark);

  // Eyes
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x - 3, y - 20, 1.3, 0, Math.PI * 2);
  ctx.arc(x + 3, y - 20, 1.3, 0, Math.PI * 2);
  ctx.fill();
}

// Small catcher peeking up behind home plate. Drawn only during a steal so
// the throw has a visible origin. We see the top of his helmet, his mask
// cage, and a raised glove (mid-throw pose).
function drawCatcher(ctx) {
  const cx = PLATE.x;
  const cy = PLATE.y - 6;  // his shoulder line just behind the plate
  const jersey = '#c0392b';
  const jerseyDark = darken(jersey, 0.35);
  const skin = '#F2C8A0';
  const gear = '#2c3e50';

  // Crouched torso (small wedge)
  outlinedPath(ctx, (c) => {
    c.moveTo(cx - 18, cy);
    c.lineTo(cx + 18, cy);
    c.lineTo(cx + 14, cy + 18);
    c.lineTo(cx - 14, cy + 18);
    c.closePath();
  }, jersey);
  ctx.fillStyle = jerseyDark;
  ctx.fillRect(cx - 18, cy, 5, 18);

  // Head + mask (round dome)
  outlinedCircle(ctx, cx, cy - 12, 13, gear);
  // Mask cage bars
  ctx.strokeStyle = '#1a252f';
  ctx.lineWidth = 1.5;
  [-6, -2, 2, 6].forEach((ox) => {
    ctx.beginPath();
    ctx.moveTo(cx + ox, cy - 18);
    ctx.lineTo(cx + ox, cy - 2);
    ctx.stroke();
  });
  // Skin patch between mask and shoulders
  outlinedRect(ctx, cx - 6, cy - 3, 12, 4, skin);

  // Raised throwing arm + glove on the right side (mid-throw)
  outlinedPath(ctx, (c) => {
    c.moveTo(cx + 14, cy);
    c.lineTo(cx + 20, cy);
    c.lineTo(cx + 26, cy - 18);
    c.lineTo(cx + 20, cy - 22);
    c.closePath();
  }, jersey);
  // Glove (where the throw originates from)
  outlinedCircle(ctx, cx + 24, cy - 24, 6, '#6b4a2b');
}

// Base runner — same body proportions as a fielder but in the player's team
// color so you can tell whose team is on base. Used to mark which bases are
// occupied. Drawn at a small scale to read as "in the distance."
function drawRunner(ctx, x, y, teamColor, scale = 0.7) {
  if (scale !== 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.translate(-x, -y);
  }
  drawRunnerBody(ctx, x, y, teamColor);
  if (scale !== 1) {
    ctx.restore();
  }
}

function drawRunnerBody(ctx, x, y, teamColor) {
  const jersey = teamColor || '#1f3a93';
  const jerseyDark = darken(jersey, 0.35);
  const pants = '#F5F1E8';
  const skin = '#F2C8A0';
  void jerseyDark;  // reserved for future shading

  // Legs (standing ready)
  outlinedPath(ctx, (c) => {
    c.moveTo(x + 1, y + 4);
    c.lineTo(x + 9, y + 4);
    c.lineTo(x + 11, y + 34);
    c.lineTo(x + 3, y + 34);
    c.closePath();
  }, pants);
  outlinedRect(ctx, x + 1, y + 32, 12, 4, INK);

  outlinedPath(ctx, (c) => {
    c.moveTo(x - 9, y + 4);
    c.lineTo(x - 1, y + 4);
    c.lineTo(x - 3, y + 34);
    c.lineTo(x - 11, y + 34);
    c.closePath();
  }, pants);
  outlinedRect(ctx, x - 13, y + 32, 12, 4, INK);

  // Belt
  outlinedRect(ctx, x - 11, y + 2, 22, 3, INK);

  // Torso
  outlinedPath(ctx, (c) => {
    c.moveTo(x - 12, y - 14);
    c.lineTo(x + 12, y - 14);
    c.lineTo(x + 11, y + 4);
    c.lineTo(x - 11, y + 4);
    c.closePath();
  }, jersey);

  // Both arms at sides (relaxed)
  outlinedPath(ctx, (c) => {
    c.moveTo(x - 12, y - 12);
    c.lineTo(x - 6, y - 12);
    c.lineTo(x - 8, y + 4);
    c.lineTo(x - 14, y + 4);
    c.closePath();
  }, jersey);
  outlinedPath(ctx, (c) => {
    c.moveTo(x + 6, y - 12);
    c.lineTo(x + 12, y - 12);
    c.lineTo(x + 14, y + 4);
    c.lineTo(x + 8, y + 4);
    c.closePath();
  }, jersey);

  // Hands
  outlinedCircle(ctx, x - 11, y + 6, 2.5, skin);
  outlinedCircle(ctx, x + 11, y + 6, 2.5, skin);

  // Head
  outlinedCircle(ctx, x, y - 22, 8, skin);

  // Helmet (team color)
  outlinedPath(ctx, (c) => {
    c.arc(x, y - 26, 8, Math.PI, Math.PI * 2);
    c.lineTo(x + 8, y - 23);
    c.lineTo(x - 8, y - 23);
    c.closePath();
  }, jersey);

  // Eyes
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x - 3, y - 20, 1.3, 0, Math.PI * 2);
  ctx.arc(x + 3, y - 20, 1.3, 0, Math.PI * 2);
  ctx.fill();
}

// =============================================================================
// CHIBI BACK-3/4 BATTER — Baseball-9 style camera (behind home plate, looking
// at the pitcher in the distance). Right-handed batter standing in the LEFT
// batter's box.
//
// Pre-swing: we see his back-right side (~25% front visible at the helmet, the
// rest is back+right shoulder). The bat is cocked vertically over his right
// shoulder. As he swings, his whole body rotates ~90° clockwise (camera POV) —
// front shoulder pulls back toward 3rd base, back shoulder drives toward 1st.
// At extension we see his full back; the jersey number "9" rotates into view.
//
// We model this as THREE keyframes (Stance, Contact, Extension) interpolated
// over swing progress t∈[0,1]. Each keyframe stores: body rotation, hand
// position, bat angle, and a torso-twist factor that controls how much of the
// front vs. back of the batter is visible (0 = all back, 1 = some front).
// =============================================================================

function lerp(a, b, k) { return a + (b - a) * k; }
function easeOut(k) { return 1 - (1 - k) * (1 - k); }

// Three keyframes. All offsets are relative to BATTER (x, y).
// frontFactor: 0 = pure back view, 1 = some front-right visible (helmet face,
// chest stripe). At stance we still see a bit of front; at extension we see only back.
const SWING_KEYFRAMES = {
  stance: {
    bodyRot: 0,           // body rotation (rad) around hips, + = clockwise from camera
    frontFactor: 0.40,    // we see some front-right of the body
    handsX: 26, handsY: -48,    // hands behind right shoulder
    batAngle: -Math.PI * 0.38,  // bat cocked back over right shoulder (not straight up)
    batLen: 1.0,
    headTwist: -0.15,     // head turned slightly toward pitcher (left)
    leadFootDX: -28,      // front (left) foot toward pitcher — wide stance
    backFootDX: 28,       // back (right) foot away from pitcher
    hipShift: 0,
  },
  contact: {
    bodyRot: 0.55,        // body has rotated ~32° clockwise
    frontFactor: 0.10,    // mostly back now, just sliver of front
    handsX: -28, handsY: -42,
    batAngle: -Math.PI * 1.02,  // bat horizontal, pointing left toward pitcher
    batLen: 0.55,         // FORESHORTENED — barrel is pointing into the screen
    headTwist: -0.05,     // head still tracks ball
    leadFootDX: -32,      // front foot stepped forward
    backFootDX: 22,       // back foot pivoting inward
    hipShift: -3,         // hips driven toward pitcher
  },
  extension: {
    bodyRot: 1.0,         // body fully turned, we see full back
    frontFactor: 0.0,     // pure back view, jersey "9" facing camera
    handsX: -38, handsY: -68,  // hands wrapped up over left shoulder
    batAngle: -Math.PI * 1.55,  // bat wrapped pointing down-and-back behind left side
    batLen: 0.95,         // back to mostly full length (now visible side-on again)
    headTwist: 0.20,      // head following the swing through
    leadFootDX: -32,
    backFootDX: 14,       // back foot turned, on toe
    hipShift: -2,
  },
};

function swingPoseAt(t) {
  if (t <= 0) return { ...SWING_KEYFRAMES.stance };
  if (t >= 1) return { ...SWING_KEYFRAMES.extension };

  const kf = SWING_KEYFRAMES;
  let from, to, k;
  if (t < 0.50) {
    // Stance → Contact (load + drive). Slow load, snappy drive.
    const u = t / 0.50;
    from = kf.stance; to = kf.contact;
    k = u < 0.4 ? u * 0.5 : 0.20 + (u - 0.4) * 1.33;  // slow first 40%, fast next 60%
    k = Math.min(1, k);
  } else {
    // Contact → Extension (follow-through). Ease-out.
    const u = (t - 0.50) / 0.50;
    from = kf.contact; to = kf.extension;
    k = easeOut(u);
  }

  return {
    bodyRot: lerp(from.bodyRot, to.bodyRot, k),
    frontFactor: lerp(from.frontFactor, to.frontFactor, k),
    handsX: lerp(from.handsX, to.handsX, k),
    handsY: lerp(from.handsY, to.handsY, k),
    batAngle: lerp(from.batAngle, to.batAngle, k),
    batLen: lerp(from.batLen, to.batLen, k),
    headTwist: lerp(from.headTwist, to.headTwist, k),
    leadFootDX: lerp(from.leadFootDX, to.leadFootDX, k),
    backFootDX: lerp(from.backFootDX, to.backFootDX, k),
    hipShift: lerp(from.hipShift, to.hipShift, k),
  };
}

// Bat tip position for the swing-trail effect.
function swingTipAt(x, y, t) {
  const p = swingPoseAt(t);
  const handsX = x + p.handsX + p.hipShift;
  const handsY = y + p.handsY;
  const len = 78 * p.batLen;
  return {
    x: handsX + Math.cos(p.batAngle) * len,
    y: handsY + Math.sin(p.batAngle) * len,
  };
}

function drawBatter(ctx, teamColor, batSwingT, teamNameShort) {
  const x = BATTER.x;
  const y = BATTER.y;
  const t = batSwingT == null ? 0 : batSwingT;
  const pose = swingPoseAt(t);

  const jersey = teamColor || '#1f3a93';
  const jerseyDark = darken(jersey, 0.35);
  const jerseyLight = lighten(jersey, 0.20);
  const pants = '#F5F1E8';
  const pantsDark = darken(pants, 0.18);
  const skin = '#E7B691';
  const skinDark = darken(skin, 0.18);
  const helmet = jersey;
  const helmetDark = jerseyDark;
  const helmetLight = jerseyLight;

  const front = pose.frontFactor;       // 0 = pure back, 1 = some front
  const rot = pose.bodyRot;             // 0 = stance, 1 = extension
  const hx = pose.hipShift;             // horizontal hip shift toward pitcher

  // ---- LEGS (chibi: short and chunky, planted wide) ----
  // Lead leg = LEFT on screen (toward pitcher). Back leg = RIGHT.
  // During the swing the lead foot stays planted, the back foot pivots inward.
  const leadFX = x + pose.leadFootDX;
  const backFX = x + pose.backFootDX;
  const footY = y + 62;
  const kneeY = y + 30;

  // Back leg (drawn first so lead leg sits in front)
  outlinedPath(ctx, (c) => {
    c.moveTo(backFX - 11, footY - 4);
    c.lineTo(backFX + 13, footY - 4);
    c.lineTo(x + 10 + hx, kneeY);
    c.lineTo(x - 4 + hx, kneeY);
    c.closePath();
  }, pants);
  // Back leg shadow (right side)
  ctx.fillStyle = pantsDark;
  ctx.beginPath();
  ctx.moveTo(backFX + 8, footY - 4);
  ctx.lineTo(backFX + 13, footY - 4);
  ctx.lineTo(x + 10 + hx, kneeY);
  ctx.lineTo(x + 4 + hx, kneeY);
  ctx.closePath();
  ctx.fill();
  // Back cleat
  outlinedRect(ctx, backFX - 14, footY - 2, 30, 10, INK);

  // Lead leg
  outlinedPath(ctx, (c) => {
    c.moveTo(leadFX - 13, footY - 4);
    c.lineTo(leadFX + 11, footY - 4);
    c.lineTo(x + 4 + hx, kneeY);
    c.lineTo(x - 10 + hx, kneeY);
    c.closePath();
  }, pants);
  ctx.fillStyle = pantsDark;
  ctx.beginPath();
  ctx.moveTo(leadFX + 6, footY - 4);
  ctx.lineTo(leadFX + 11, footY - 4);
  ctx.lineTo(x + 4 + hx, kneeY);
  ctx.lineTo(x - 2 + hx, kneeY);
  ctx.closePath();
  ctx.fill();
  // Lead cleat
  outlinedRect(ctx, leadFX - 16, footY - 2, 30, 10, INK);

  // ---- HIPS / BELT ----
  outlinedRect(ctx, x - 26 + hx, y + 10, 52, 9, INK);

  // ---- TORSO (chibi: short, wide; rotates with bodyRot) ----
  // Width tapers from "wider front-3/4" (stance) to "narrower pure-back" (extension)
  // because we lose perspective width as he turns. Use rot to drive it.
  const torsoTopY = y - 44;
  const torsoBotY = y + 10;
  const torsoWide = lerp(36, 30, rot);   // shoulder half-width
  const torsoNarrow = lerp(28, 24, rot); // hip half-width

  outlinedPath(ctx, (c) => {
    c.moveTo(x - torsoWide + hx, torsoTopY);
    c.lineTo(x + torsoWide + hx, torsoTopY);
    c.lineTo(x + torsoNarrow + hx, torsoBotY);
    c.lineTo(x - torsoNarrow + hx, torsoBotY);
    c.closePath();
  }, jersey);

  // Torso shading: a dark vertical band on the FAR side (right when stance,
  // left when extension), and a light highlight band on the NEAR side. This
  // is what gives the chibi its 3D feel without true rendering.
  // At stance, front-right is lit (jerseyLight on right), back is dark.
  // At extension, the lighting flips because he's now seen from behind.
  // We approximate by interpolating the shadow x-position with rot.
  const shadowX = lerp(x - torsoWide * 0.9, x + torsoWide * 0.1, rot) + hx;
  ctx.fillStyle = jerseyDark;
  ctx.beginPath();
  ctx.moveTo(shadowX, torsoTopY);
  ctx.lineTo(shadowX + 10, torsoTopY);
  ctx.lineTo(shadowX + 8, torsoBotY);
  ctx.lineTo(shadowX - 2, torsoBotY);
  ctx.closePath();
  ctx.fill();

  // Highlight band (subtle)
  const highlightX = lerp(x + torsoWide * 0.4, x - torsoWide * 0.4, rot) + hx;
  ctx.fillStyle = jerseyLight;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.moveTo(highlightX, torsoTopY + 4);
  ctx.lineTo(highlightX + 6, torsoTopY + 4);
  ctx.lineTo(highlightX + 4, torsoBotY - 4);
  ctx.lineTo(highlightX - 2, torsoBotY - 4);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // ---- JERSEY GRAPHIC ----
  // When front-facing (front > 0.2): show team name + small chest logo on front.
  // When back-facing (front < 0.3): show big jersey number on back.
  // Crossfade between them based on front.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (front > 0.05) {
    // Front-facing chest text (small team label)
    ctx.globalAlpha = front;
    ctx.fillStyle = '#F5F1E8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.font = 'bold 10px Fredoka, sans-serif';
    const label = (teamNameShort || 'TEAM').toUpperCase().substring(0, 8);
    ctx.strokeText(label, x + hx, y - 28);
    ctx.fillText(label, x + hx, y - 28);
  }
  if (front < 0.5) {
    // Back-facing jersey number (big "9")
    ctx.globalAlpha = 1 - front * 1.5;
    if (ctx.globalAlpha > 0) {
      ctx.fillStyle = '#F5F1E8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.font = 'bold 38px Fredoka, sans-serif';
      ctx.strokeText('9', x + hx, y - 16);
      ctx.fillText('9', x + hx, y - 16);
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // ---- ARMS ----
  // Both arms hold the bat. Right (back) arm is closer to camera at stance,
  // hidden behind torso at extension. Left (front) arm sweeps across the body.
  // We render them as simple sleeve-quads from shoulder to hands.
  const handsAbsX = x + pose.handsX + hx;
  const handsAbsY = y + pose.handsY;

  // Right shoulder anchor — moves toward the LEFT of the torso as body rotates
  // (because the right shoulder rotates around to where we now see his back)
  const rShoulderX = lerp(x + 28, x - 18, rot) + hx;
  const rShoulderY = torsoTopY + 4;
  // Left shoulder — moves the opposite way
  const lShoulderX = lerp(x - 22, x + 26, rot) + hx;
  const lShoulderY = torsoTopY + 4;

  // Back arm (right) — drawn first so front arm overlaps it
  outlinedPath(ctx, (c) => {
    c.moveTo(rShoulderX - 6, rShoulderY);
    c.lineTo(rShoulderX + 10, rShoulderY);
    const elbowX = (rShoulderX + handsAbsX) / 2 + 6;
    const elbowY = (rShoulderY + handsAbsY) / 2 - 2;
    c.lineTo(elbowX + 4, elbowY);
    c.lineTo(handsAbsX + 4, handsAbsY + 6);
    c.lineTo(handsAbsX - 6, handsAbsY + 6);
    c.lineTo(elbowX - 6, elbowY + 4);
    c.closePath();
  }, jerseyDark);

  // Front arm (left) — bright jersey
  outlinedPath(ctx, (c) => {
    c.moveTo(lShoulderX - 8, lShoulderY);
    c.lineTo(lShoulderX + 4, lShoulderY);
    const elbowX = (lShoulderX + handsAbsX) / 2;
    const elbowY = (lShoulderY + handsAbsY) / 2 + 4;
    c.lineTo(elbowX + 2, elbowY);
    c.lineTo(handsAbsX, handsAbsY + 4);
    c.lineTo(handsAbsX - 8, handsAbsY + 4);
    c.lineTo(elbowX - 4, elbowY + 4);
    c.closePath();
  }, jersey);

  // ---- HANDS (skin) ----
  outlinedCircle(ctx, handsAbsX, handsAbsY, 7, skin);
  outlinedCircle(ctx, handsAbsX + 4, handsAbsY - 2, 6, skin);

  // ---- HEAD + HELMET (chibi: oversized ~1.4× normal proportions) ----
  // Head sits above shoulders with a slight tilt that comes from headTwist.
  const headY = torsoTopY - 18;
  const headX = x + hx + Math.sin(pose.headTwist) * 6;
  const headR = 26;  // chibi: BIG head

  // Neck
  outlinedRect(ctx, headX - 8, torsoTopY - 4, 16, 8, skin);

  // Helmet base (full circle)
  outlinedCircle(ctx, headX, headY, headR, helmet);

  // Helmet shading: dark crescent on the BACK side of the helmet (away from
  // pitcher). At stance the back of the head is on the RIGHT side of the
  // helmet (camera sees back-right of batter, so helmet right edge = back).
  // As body rotates clockwise, the back rotates further around — at extension
  // we see his pure back, so the dark side is now on the LEFT of helmet
  // (back is now wrapped around to that side).
  // Arc goes from (start) to (end) clockwise, covering ~140° on the back.
  const helmetShadowStart = lerp(-Math.PI * 0.30, Math.PI * 0.70, rot);
  const helmetShadowEnd   = lerp(Math.PI * 0.50,  Math.PI * 1.50, rot);
  ctx.fillStyle = helmetDark;
  ctx.beginPath();
  ctx.arc(headX, headY, headR, helmetShadowStart, helmetShadowEnd);
  ctx.lineTo(headX, headY);
  ctx.closePath();
  ctx.fill();
  // Re-stroke helmet outline
  ctx.beginPath();
  ctx.arc(headX, headY, headR, 0, Math.PI * 2);
  inkStroke(ctx);

  // Helmet bill — flat ellipse on the FRONT of the helmet (pitcher-facing).
  // At stance, front-of-helmet = LEFT side of head (toward pitcher). Bill
  // angle migrates with body rotation as head turns through the swing.
  const billAngle = lerp(Math.PI * 0.95, Math.PI * 1.45, rot);
  const billCX = headX + Math.cos(billAngle) * (headR - 4);
  const billCY = headY + Math.sin(billAngle) * (headR - 4);
  ctx.save();
  ctx.translate(billCX, billCY);
  ctx.rotate(billAngle - Math.PI);  // bill points outward
  ctx.fillStyle = helmet;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Bill underside shadow
  ctx.fillStyle = helmetDark;
  ctx.beginPath();
  ctx.ellipse(0, 2, 13, 3, 0, 0, Math.PI);
  ctx.fill();
  ctx.restore();

  // Helmet highlight (small light circle on the LIT side — upper-front)
  ctx.fillStyle = helmetLight;
  ctx.globalAlpha = 0.7;
  const hlAngle = lerp(Math.PI * 1.20, Math.PI * 1.65, rot);
  const hlX = headX + Math.cos(hlAngle) * (headR * 0.55);
  const hlY = headY + Math.sin(hlAngle) * (headR * 0.55);
  ctx.beginPath();
  ctx.arc(hlX, hlY, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // FACE — only visible while front > 0.10. The face is on the FRONT-LEFT of
  // the helmet (pitcher-facing side) at stance. We draw cheek + ear-flap +
  // single dot eye. As batter rotates, frontFactor → 0 fades it out.
  if (front > 0.10) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, front * 2.2);

    // Anchor face elements on the LEFT side of helmet (toward pitcher).
    // faceCX/faceCY = front-of-helmet point at the equator.
    const faceCX = headX - headR + 7;
    const faceCY = headY + 2;

    // Cheek (rounded protrusion on the front-left)
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(faceCX - 1, faceCY + 4, 8, Math.PI * 0.4, Math.PI * 1.6);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Cheek shadow under the chin
    ctx.fillStyle = skinDark;
    ctx.beginPath();
    ctx.arc(faceCX - 1, faceCY + 8, 4, Math.PI * 0.5, Math.PI * 1.5);
    ctx.fill();

    // Ear flap (jersey-color) covering the ear, sits on the helmet edge
    outlinedPath(ctx, (c) => {
      c.moveTo(faceCX + 6, faceCY - 8);
      c.lineTo(faceCX + 2, faceCY + 4);
      c.lineTo(faceCX + 8, faceCY + 12);
      c.lineTo(faceCX + 14, faceCY + 4);
      c.closePath();
    }, helmetDark);

    // Single eye dot (chibi style)
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(faceCX + 1, faceCY - 2, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // ---- BAT ----
  // Drawn AFTER body so it's on top. Bat is foreshortened during contact via batLen.
  ctx.save();
  ctx.translate(handsAbsX, handsAbsY);
  ctx.rotate(pose.batAngle);
  ctx.scale(pose.batLen, lerp(1.0, 1.3, 1 - pose.batLen));  // length shrinks, width grows when foreshortened

  // Bat shaft (tapered from grip to barrel)
  ctx.fillStyle = '#C9A36B';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(50, -7);
  ctx.lineTo(78, -10);
  ctx.lineTo(78, 10);
  ctx.lineTo(50, 7);
  ctx.lineTo(0, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Wood grain shadow
  ctx.fillStyle = '#8B5E34';
  ctx.beginPath();
  ctx.moveTo(50, 2);
  ctx.lineTo(78, 4);
  ctx.lineTo(78, 10);
  ctx.lineTo(50, 7);
  ctx.closePath();
  ctx.fill();
  // Grip tape
  ctx.fillStyle = '#222';
  ctx.fillRect(0, -4, 14, 8);
  ctx.strokeRect(0, -4, 14, 8);
  // Knob
  ctx.beginPath();
  ctx.arc(-3, 0, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#C9A36B';
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // ---- SWING TRAIL (motion blur) ----
  if (batSwingT != null && batSwingT > 0.30 && batSwingT < 0.95) {
    ctx.save();
    const fade = batSwingT < 0.40 ? (batSwingT - 0.30) / 0.10
               : batSwingT > 0.85 ? (0.95 - batSwingT) / 0.10
               : 1;
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.55 * fade})`;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const samples = 10;
    const trailStart = Math.max(0.30, t - 0.22);
    for (let i = 0; i <= samples; i++) {
      const ts = trailStart + (t - trailStart) * (i / samples);
      const p = swingTipAt(x, y, ts);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function drawBall(ctx, x, y, size = 7) {
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#c0392b';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x, y, size, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Stitching hint
  ctx.beginPath();
  ctx.arc(x, y, size - 2, Math.PI * 0.2, Math.PI * 0.8);
  ctx.stroke();
}

// A flaming red fireball: a glowing red ball with a trailing flame behind it.
// `dir` points back toward where it came from (the flame streams out the back).
// `flick` (0..1) animates the flame flicker. Drawn for the Fireball powerup.
function drawFireball(ctx, x, y, size, dirX, dirY, flick) {
  ctx.save();
  // Flame trail — a few stacked translucent ellipses streaming behind the ball
  const len = size * (3 + flick * 1.5);
  for (let i = 5; i >= 1; i--) {
    const f = i / 5;
    const tx = x - dirX * len * f;
    const ty = y - dirY * len * f;
    ctx.globalAlpha = 0.5 * (1 - f) + 0.15;
    ctx.fillStyle = i > 3 ? '#FFD23F' : (i > 1 ? '#FF7A1A' : '#E0301E');
    ctx.beginPath();
    ctx.arc(tx, ty, size * (1.1 - f * 0.6) * (0.9 + flick * 0.3), 0, Math.PI * 2);
    ctx.fill();
  }
  // Outer glow
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = '#FF6A00';
  ctx.beginPath();
  ctx.arc(x, y, size * 1.5, 0, Math.PI * 2);
  ctx.fill();
  // The red-hot ball core
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#E0301E';
  ctx.strokeStyle = '#7a0d00';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x, y, size, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Bright hot spot
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = '#FFE08A';
  ctx.beginPath();
  ctx.arc(x - size * 0.3, y - size * 0.3, size * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLandingMarker(ctx, targetX, targetY, strength) {
  // Glowing ring at predicted landing spot; strength grows as pitch nears plate
  ctx.save();
  const r = 10 + strength * 8;
  ctx.globalAlpha = 0.35 + strength * 0.45;
  ctx.strokeStyle = '#FFEA2B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(targetX, targetY, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = '#FFEA2B';
  ctx.beginPath();
  ctx.arc(targetX, targetY, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function computeLanding(pitch) {
  // pitch.x/y are normalized (-1..1 ≈ zone edge, outside = ball)
  return {
    x: ZONE.cx + pitch.x * (ZONE.w / 2),
    y: ZONE.cy + pitch.y * (ZONE.h / 2),
  };
}

function computeBallAt(pitch, t) {
  // Catcher cam: ball starts tiny at pitcher's release point (far away) and
  // grows dramatically as it approaches the camera. This is the key depth cue.
  const land = computeLanding(pitch);
  const sx = PITCH_RELEASE.x;
  const sy = PITCH_RELEASE.y;

  // Changeup deception: the ball LOOKS fast out of the hand, then slows down
  // before the plate. We ease the visual progress (fast early, slow late) with
  // 1-(1-t)^2 for the changeup only. The actual pitch duration is unchanged —
  // this only shapes how the ball moves along its path, so the fast-then-slow
  // look fools the timing. Other pitches travel at a steady pace (linear t).
  const tv = pitch.type === 'Changeup' ? 1 - (1 - t) * (1 - t) : t;

  // Pitch break: sliders/curveballs drift as they near the plate. Scaled by
  // tv*tv so the break is gentle early and sharpest right before the plate
  // (a realistic "late break"). breakX/breakY are in zone-half units.
  const breakProgress = tv * tv;
  const breakPxX = (pitch.breakX || 0) * (ZONE.w / 2) * breakProgress;
  const breakPxY = (pitch.breakY || 0) * (ZONE.h / 2) * breakProgress;

  const x = sx + (land.x - sx) * tv + breakPxX;
  // Slight arc so the pitch has some air, plus any downward break
  const arc = Math.sin(tv * Math.PI) * -20;
  const y = sy + (land.y - sy) * tv + arc + breakPxY;
  // Ball size grows from 2px (far) to 14px (near) - strong perspective cue
  const size = 2.5 + tv * 11;
  return { x, y, size, land };
}

// How far the ball flew, in feet. A home run always clears the 309 ft wall;
// every other kind of contact lands somewhere shorter. We pick a random number
// in each band so the same hit type shows a different distance each time.
function hitDistanceFt(type) {
  const randInt = (min, max) => Math.floor(min + Math.random() * (max - min + 1));
  switch (type) {
    case 'homerun': return randInt(310, 460);
    case 'triple':  return randInt(280, 308);
    case 'double':  return randInt(210, 279);
    case 'single':  return randInt(120, 209);
    case 'flyout':  return randInt(230, 300);
    case 'groundout': return randInt(45, 130);
    case 'foul':    return randInt(60, 250);
    default:        return randInt(80, 200);
  }
}

// Build a hit-ball trajectory based on the swing result type. The ball flies
// from the contact point (near the strike zone) outward toward the field, on
// an arc that varies by hit type — grounders are flat, fly balls peak high,
// home runs sail over the wall, fouls go back over the batter.
//
// Returns: { kind, origin, target, peakY, duration }
//   origin: starting (x, y) at contact
//   target: ending (x, y) where the ball "lands" (or goes off-screen for HR)
//   peakY: minimum y the ball reaches at midflight (lower = higher arc)
// Miss trajectory — when the batter swings and misses, the ball doesn't just
// vanish; it continues from wherever the pitch was crossing the plate down
// past the batter into the catcher's mitt (off-screen toward the camera).
// `pitchLand` is the strike-zone landing point of the pitch.
function buildMissTrajectory(pitchLand) {
  return {
    kind: 'miss',
    // Start at the pitch landing point (where bat would've met ball)
    origin: { x: pitchLand.x, y: pitchLand.y },
    // Continue past the batter to bottom-center of the canvas (catcher area)
    target: { x: PLATE.x, y: CH + 30 },
    // Slight downward bow so it looks like a real pitch crossing the plate
    peakY: pitchLand.y + 10,
    duration: 350,
  };
}

function buildHitTrajectory(resultType) {
  // Contact point: just in front of and above home plate (where the strike
  // zone is — that's where the bat met the ball).
  const origin = { x: ZONE.cx, y: ZONE.cy + 5 };

  // Add a random horizontal spread so consecutive hits go to different places
  // — keeps the visual interesting.
  const spread = (Math.random() - 0.5) * 200;  // ±100px horizontal variation

  switch (resultType) {
    case 'homerun':
      return {
        kind: 'homerun',
        origin,
        target: { x: ZONE.cx + spread * 1.5, y: 100 },  // sails toward bleachers
        peakY: 70,                                      // very high arc
        duration: 1400,
      };
    case 'triple':
      return {
        kind: 'triple',
        origin,
        target: { x: ZONE.cx + spread * 1.4, y: 235 },  // deep outfield, near wall
        peakY: 160,
        duration: 1100,
      };
    case 'double':
      return {
        kind: 'double',
        origin,
        target: { x: ZONE.cx + spread * 1.2, y: 275 },  // outfield gap
        peakY: 200,
        duration: 950,
      };
    case 'single':
      return {
        kind: 'single',
        origin,
        target: { x: ZONE.cx + spread, y: 305 },        // shallow outfield / infield
        peakY: 280,                                     // line drive — lower arc
        duration: 800,
      };
    case 'flyout':
      return {
        kind: 'flyout',
        origin,
        target: { x: ZONE.cx + spread * 0.8, y: 290 },  // caught in outfield
        peakY: 150,                                     // high pop-up
        duration: 1100,
      };
    case 'groundout':
      return {
        kind: 'groundout',
        origin,
        target: { x: ZONE.cx + spread * 0.6, y: 360 },  // skips through infield
        peakY: 355,                                     // basically no arc — ground ball
        duration: 750,
      };
    case 'foul':
      return {
        kind: 'foul',
        // Foul goes back over the batter / behind home plate — off-screen
        // toward the camera (down + sideways).
        origin,
        target: { x: Math.random() < 0.5 ? -50 : CW + 50, y: CH + 50 },
        peakY: 300,
        duration: 700,
      };
    default:
      return {
        kind: 'single',
        origin,
        target: { x: ZONE.cx + spread, y: 305 },
        peakY: 280,
        duration: 800,
      };
  }
}

// Position of the hit ball at progress t∈[0,1]. Parabolic arc from origin to
// target, peaking at peakY at t=0.5.
function computeHitBallAt(traj, t) {
  const { origin, target, peakY } = traj;
  const x = origin.x + (target.x - origin.x) * t;
  // Quadratic Bezier-ish vertical motion: y(t) = (1-t)²·y0 + 2t(1-t)·yPeak + t²·y1
  // This gives a smooth arc that reaches peakY at t=0.5.
  const u = 1 - t;
  const y = u * u * origin.y + 2 * u * t * peakY + t * t * target.y;
  // Ball grows as it flies toward the camera (foreground), shrinks as it goes
  // deeper (background). y > 350 = foreground; y < 250 = deep.
  const depthFactor = Math.max(0, Math.min(1, (y - 230) / 220));
  const size = 4 + depthFactor * 8;
  return { x, y, size };
}

// Where a fielder ('ss' or '2b') should be drawn right now.
//   - No chase active OR this fielder isn't chasing → at home position
//   - Chase phase (now < chaseEnd) → moving from home toward the ball
//   - Return phase (chaseEnd ≤ now < returnEnd) → moving from ball back home
function computeFielderPos(who, chase, now) {
  const home = who === 'ss' ? SHORTSTOP_HOME : SECOND_BASE_HOME;
  if (!chase || chase.who !== who) return home;
  if (now < chase.chaseStart) return home;
  if (now < chase.chaseEnd) {
    // Chasing toward the ball
    const t = (now - chase.chaseStart) / (chase.chaseEnd - chase.chaseStart);
    // Ease-out so they sprint hard at first then ease into the catch
    const k = 1 - (1 - t) * (1 - t);
    return {
      x: home.x + (chase.target.x - home.x) * k,
      y: home.y + (chase.target.y - home.y) * k,
    };
  }
  if (now < chase.returnEnd) {
    // Jogging back to the home position
    const t = (now - chase.chaseEnd) / (chase.returnEnd - chase.chaseEnd);
    return {
      x: chase.target.x + (home.x - chase.target.x) * t,
      y: chase.target.y + (home.y - chase.target.y) * t,
    };
  }
  return home;
}

// =============================================================================
// BATTER SPRITE SYSTEM
// =============================================================================
// Plays an 8-frame swing animation from a single sprite sheet. The artist
// delivers one PNG containing all 8 frames in a horizontal strip; we slice
// the right frame each render.
//
// Sprite sheet contract:
//   public/sprites/batter/swing-sheet.png
//   2048 × 256 px (8 frames × 256 px wide, 256 px tall)
//   Transparent background, character anchored at the same feet position
//   in every frame.
//
// If the sheet fails to load, we fall back to a generated placeholder sheet
// (numbered rectangles) so the system stays testable. If the whole loader
// fails, the render loop falls back further to the math-based drawBatter().
//
// To swap in updated art: drop the new swing-sheet.png in place. That's it.
// =============================================================================

const SPRITE_FRAME_COUNT = 8;
const SPRITE_SOURCE_FRAME = 256;  // each frame is 256×256 in the source sheet
const SPRITE_DISPLAY_SIZE = 384;  // displayed size on canvas (square) — 2× the previous 192 so the chibi batter dominates the foreground like in Baseball 9
const SPRITE_SHEET_PATH = '/sprites/batter/swing-sheet.png';

// Painted stadium/field background (replaces the code-drawn sky + outfield +
// jumbotron). The code-drawn infield/plate/batter's-box/strike-zone still draw
// on top so gameplay geometry stays aligned. If this image fails to load we
// fall back to the original all-code background.
const FIELD_IMAGE_PATH = '/field/stadium.png?v=2';

// Generate a placeholder sprite sheet as a data-URL PNG. Eight numbered
// rectangles in a horizontal strip — obviously placeholders, but match the
// real sheet's layout so the slicing logic is exercised end-to-end.
function makePlaceholderSheet() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = SPRITE_SOURCE_FRAME * SPRITE_FRAME_COUNT;
  c.height = SPRITE_SOURCE_FRAME;
  const x = c.getContext('2d');
  for (let i = 0; i < SPRITE_FRAME_COUNT; i++) {
    const fx = i * SPRITE_SOURCE_FRAME;
    // Frame backdrop
    x.fillStyle = 'rgba(0, 0, 0, 0.25)';
    x.fillRect(fx, 0, SPRITE_SOURCE_FRAME, SPRITE_SOURCE_FRAME);
    // Border
    x.strokeStyle = '#FFB627';
    x.lineWidth = 4;
    x.strokeRect(fx + 2, 2, SPRITE_SOURCE_FRAME - 4, SPRITE_SOURCE_FRAME - 4);
    // Big frame number
    x.fillStyle = '#FFB627';
    x.font = 'bold 128px sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(String(i + 1), fx + SPRITE_SOURCE_FRAME / 2, SPRITE_SOURCE_FRAME / 2 - 12);
    x.font = 'bold 22px sans-serif';
    x.fillText('PLACEHOLDER', fx + SPRITE_SOURCE_FRAME / 2, SPRITE_SOURCE_FRAME / 2 + 76);
    // Feet-anchor tick at bottom-center
    x.fillStyle = '#FF5050';
    x.fillRect(fx + SPRITE_SOURCE_FRAME / 2 - 2, SPRITE_SOURCE_FRAME - 12, 4, 8);
  }
  return c.toDataURL('image/png');
}

// Make the opponent from the exact same art as the player's batter, changing
// only blue uniform pixels to red. Skin, bat, pants, shoes, and shading stay
// untouched, so both batters have the same healthy pose and animation.
function makeOpponentBatterSheet(source) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = source.naturalWidth;
  canvas.height = source.naturalHeight;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(source, 0, 0);
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  const pixels = image.data;

  for (let i = 0; i < pixels.length; i += 4) {
    const red = pixels[i];
    const green = pixels[i + 1];
    const blue = pixels[i + 2];
    const alpha = pixels[i + 3];
    const isUniformBlue = alpha > 0 && blue > 55 && blue > red * 1.18 && blue > green * 1.08;
    if (!isUniformBlue) continue;

    // Rotate the blue palette into a warm red palette while retaining each
    // pixel's original brightness, highlights, shadows, and dark outlines.
    pixels[i] = blue;
    pixels[i + 1] = Math.round(green * 0.42);
    pixels[i + 2] = Math.round(red * 0.55);
  }

  context.putImageData(image, 0, 0);
  return canvas;
}

// Preload the sprite sheet. Returns an object holding the loaded image, its
// natural dimensions, and whether we fell back to placeholders.
function loadBatterSprites() {
  const result = {
    sheet: null,                  // HTMLImageElement
    opponentSheet: null,          // same sheet with blue uniform changed to red
    frameW: SPRITE_SOURCE_FRAME,  // source-rect width per frame (derived after load)
    frameH: SPRITE_SOURCE_FRAME,  // source-rect height per frame
    usingPlaceholders: false,
    ready: false,
  };
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      result.sheet = img;
      result.opponentSheet = makeOpponentBatterSheet(img);
      // Derive per-frame width from the actual sheet dimensions so future
      // re-sizes by the artist Just Work as long as it's still 8 frames wide.
      result.frameW = img.naturalWidth / SPRITE_FRAME_COUNT;
      result.frameH = img.naturalHeight;
      result.ready = true;
      resolve(result);
    };
    img.onerror = () => {
      // Real sheet missing — generate the placeholder strip.
      const placeholder = new Image();
      placeholder.src = makePlaceholderSheet();
      placeholder.onload = () => {
        result.sheet = placeholder;
        result.frameW = placeholder.naturalWidth / SPRITE_FRAME_COUNT;
        result.frameH = placeholder.naturalHeight;
        result.usingPlaceholders = true;
        result.ready = true;
        resolve(result);
      };
    };
    img.src = SPRITE_SHEET_PATH;
  });
}

// Pick which frame to display for a given swing progress t∈[0,1] (or null
// for idle). Idle shows frame 1 (stance). During the swing, frames advance
// linearly: t=0 → frame 1, t=1 → frame 8.
function pickSwingFrameIdx(t) {
  if (t == null || t <= 0) return 0;
  if (t >= 1) return SPRITE_FRAME_COUNT - 1;
  return Math.min(SPRITE_FRAME_COUNT - 1, Math.floor(t * SPRITE_FRAME_COUNT));
}

// Draw the batter by slicing one frame out of the sprite sheet. Anchored at
// the batter's feet so the character doesn't drift through the swing.
function drawBatterSprite(ctx, sprites, batSwingT, opponent = false) {
  if (!sprites || !sprites.sheet) return false;
  const idx = pickSwingFrameIdx(batSwingT);
  const sx = idx * sprites.frameW;
  const sy = 0;
  const sw = sprites.frameW;
  const sh = sprites.frameH;
  // Anchor: the batter's visible feet should land at (BATTER.x, BATTER.y).
  // The sprite has transparent margins around the visible character:
  //   ~14% below the feet (so feet are at y ≈ 0.86 × frameH within the sprite)
  //   character is offset slightly LEFT of frame center (~42% from the left)
  // We compute dx/dy so the FEET of the visible character — not the corner of
  // the transparent frame — land exactly at BATTER. If the artist re-exports
  // with different margins, only these two constants need to change.
  const FEET_Y_RATIO = 0.68;   // visible-feet vertical position within the sprite (0=top, 1=bottom)
  const FEET_X_RATIO = 0.38;   // visible-feet horizontal position (0=left, 1=right)
  const dx = BATTER.x - SPRITE_DISPLAY_SIZE * FEET_X_RATIO;
  const dy = BATTER.y - SPRITE_DISPLAY_SIZE * FEET_Y_RATIO;
  const sheet = opponent && sprites.opponentSheet ? sprites.opponentSheet : sprites.sheet;
  ctx.drawImage(sheet, sx, sy, sw, sh, dx, dy, SPRITE_DISPLAY_SIZE, SPRITE_DISPLAY_SIZE);
  return true;
}

// ---- Component ----

export default function GameScreen({ profile, onGameEnd, onSaveAndExit, season, leagueMatchup, onTokenReward, resume, onPause }) {
  const halloween = season?.id === 'halloween';
  const christmas = season?.id === 'christmas';
  const winter = useMemo(() => christmas ? winterBackdrop() : null, [christmas]);
  const [matchup] = useState(() => leagueMatchup || getNextLeagueGame(profile));
  const [game, setGame] = useState(() => resume?.game ?? { ...createGameState(profile), playoff: matchup.playoff, opponentName: matchup.opponent.name });
  const [tokenRewardId] = useState(() => resume?.tokenRewardId ?? crypto.randomUUID());
  const earnedTokensRef = useRef(game.tokensEarned || 0);
  const settledRef = useRef(false);
  const [swingType, setSwingType] = useState(resume?.swingType ?? 'normal');
  const [diamondBatEquipped, setDiamondBatEquipped] = useState(resume?.diamondBatEquipped ?? false);
  const [swingResult, setSwingResult] = useState(null);
  const [didYouKnow, setDidYouKnow] = useState(null);
  const [studyQuestions, setStudyQuestions] = useState(null);
  // ---- Interactive defense (you pitch) ----
  const [pitchSel, setPitchSel] = useState(resume?.pitchSel ?? 'Fastball');
  const [defBatter, setDefBatter] = useState(resume?.defBatter ?? 1);
  const [defPitchLive, setDefPitchLive] = useState(false); // your pitch is in the air
  const pitchTargetRef = useRef(resume?.pitchTarget ?? { x: 0, y: 0 });
  const [showExitDialog, setShowExitDialog] = useState(false); // Exit → Save/Close

  const canvasRef = useRef(null);
  const pitchRef = useRef(null); // { pitch, startTime, duration, resolved, landing }
  const batRef = useRef(null); // { startTime, duration }
  const hitBallRef = useRef(null); // { startTime, duration, kind, origin, target, peakY }
  // Which fielder is chasing the ball + their motion timing. Has two phases:
  // chase (home → ball landing spot) then return (back home).
  const fielderChaseRef = useRef(null); // { who: 'ss'|'2b', target, chaseStart, chaseEnd, returnEnd }
  // Live steal animation — runner sprints from one base to the next while
  // the catcher's throw arcs to the target base. Resolved (safe/out) when
  // the animation finishes. Null when no steal is in flight.
  const stealAnimRef = useRef(null); // { startTime, duration, fromIdx, toIdx, willBeSafe, resolved }
  const rafRef = useRef(null);
  const batterSpritesRef = useRef(null);  // populated by loadBatterSprites()
  const fieldImageRef = useRef(null);     // painted stadium background; null until loaded
  const nightFieldRef = useRef(null);

  // Per-game hit points by player: { [playerId]: points }. A hit adds points
  // (single 10, double 20, triple 30, HR 60); outs add nothing, so a player's
  // average only ever goes UP. Handed to onGameEnd / onSaveAndExit so the
  // profile can fold it into each player's career hit points.
  const battingStatsRef = useRef({ ...resume?.battingStats });

  // Add a hit's points to the current batter. Outs don't call this — that's
  // how the average only climbs and never drops.
  const recordHit = useCallback((batter, hitType) => {
    if (!batter || !batter.id) return;
    const points = HIT_POINTS[hitType] || 0;
    if (!points) return;
    const tally = battingStatsRef.current;
    tally[batter.id] = (tally[batter.id] || 0) + points;
  }, []);

  // Diagnostic: ?sprites=placeholders forces the placeholder rectangles to
  // render even when real art isn't dropped in yet. Used to verify the swap
  // pipeline end-to-end before sprite delivery.
  const showPlaceholders = typeof window !== 'undefined'
    && new URLSearchParams(window.location.search).get('sprites') === 'placeholders';

  // Preload the 8 swing-frame sprites once at mount. Mutates a ref so the
  // render loop can read it without re-triggering its own effect.
  useEffect(() => {
    let cancelled = false;
    loadBatterSprites().then((loaded) => {
      if (!cancelled) batterSpritesRef.current = loaded;
    });
    // Preload the painted stadium background. Stays null on error so the render
    // loop falls back to the original code-drawn sky/outfield/jumbotron.
    const field = new Image();
    field.onload = () => {
      if (cancelled) return;
      fieldImageRef.current = field;
      const nightField = document.createElement('canvas');
      nightField.width = CW;
      nightField.height = CH;
      drawNightStadium(nightField.getContext('2d'), field, CW, CH);
      nightFieldRef.current = nightField;
    };
    field.src = FIELD_IMAGE_PATH;
    return () => { cancelled = true; };
  }, []);

  const currentBatter = useMemo(
    () => game.lineup[game.currentBatterIndex % game.lineup.length] || { name: '—', batting: 3 },
    [game.lineup, game.currentBatterIndex]
  );
  const teamAvg = getTeamAverage(profile.roster);

  // Render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let alive = true;
    const motion = winter && window.matchMedia('(prefers-reduced-motion: reduce)');

    const render = (time) => {
      if (!alive) return;
      ctx.clearRect(0, 0, CW, CH);

      // Catcher-cam depth layering: far -> near
      // 1-2b. Background. If the painted stadium image is loaded, use it in
      // place of the code-drawn sky + outfield + jumbotron (the infield below
      // still draws in code so gameplay positions stay aligned). Otherwise fall
      // back to the original all-code background.
      if (fieldImageRef.current) {
        ctx.drawImage(halloween && nightFieldRef.current ? nightFieldRef.current : fieldImageRef.current, 0, 0, CW, CH);
        // Live game info on the image's dark jumbotron screen
        drawImageScoreboard(ctx, game, profile.teamName);
      } else {
        drawSky(ctx);
        drawOutfield(ctx);
        if (halloween) drawNightAtmosphere(ctx, CW, CH);
        drawJumbotron(ctx, game, profile.teamName);
      }
      // The painted stadium supplies the field furniture. Draw the fallback
      // field first, then the live pitcher on top of either background.
      if (!fieldImageRef.current) {
        // Middle infielders — shortstop (left) and second baseman (right).
        const ssPos = computeFielderPos('ss', fielderChaseRef.current, Date.now());
        const sbPos = computeFielderPos('2b', fielderChaseRef.current, Date.now());
        drawFielder(ctx, ssPos.x, ssPos.y, FIELDER_SCALE);
        drawFielder(ctx, sbPos.x, sbPos.y, FIELDER_SCALE);
        // Infield (dirt, foul lines, batter's box, home plate)
        drawInfield(ctx);
      }
      if (winter) {
        drawSnow(ctx, motion.matches ? 0 : time / 1000);
        ctx.drawImage(winter, 0, 0);
      }
      const pitcherPose = getPitcherPose({
        ready: game.phase === GAME_PHASES.BATTING
          || (game.phase === GAME_PHASES.AI_BATTING && game.outs < 3),
        pitch: pitchRef.current,
        hitBall: hitBallRef.current,
        now: Date.now(),
      });
      drawPitcher(ctx, {
        ...pitcherPose,
        jersey: game.isTopHalf ? '#c0392b' : (profile.teamColor?.primary || '#2456a8'),
      });
      // Clear a finished fielder-chase regardless (harmless when fielders aren't drawn).
      if (fielderChaseRef.current && Date.now() >= fielderChaseRef.current.returnEnd) {
        fielderChaseRef.current = null;
      }

      // 4c. Base runners — drawn AFTER the infield dirt so they're visible
      // standing on the bases. game.bases is [1st, 2nd, 3rd]. We skip
      // drawing the stealing runner here — they're animated below.
      {
        const steal = stealAnimRef.current;
        const stealingFrom = steal ? steal.fromIdx : -1;
        for (let i = 0; i < 3; i++) {
          if (game.bases[i] && i !== stealingFrom) {
            const pos = BASE_POSITIONS[i];
            drawRunner(ctx, pos.x, pos.y, game.isTopHalf ? PLAYER_RUNNER_COLOR : OPP_COLOR, pos.scale);
          }
        }
      }

      // 4d. Steal animation — runner sprints from fromIdx to toIdx. The
      // catcher and throw are drawn AFTER the batter (below) so they're not
      // hidden behind the huge batter sprite.
      if (stealAnimRef.current) {
        const s = stealAnimRef.current;
        const elapsed = Date.now() - s.startTime;
        const t = Math.min(1, elapsed / s.duration);
        const fromPos = BASE_POSITIONS[s.fromIdx];
        const toPos = s.toIdx === 3
          ? { x: PLATE.x, y: PLATE.y - 10, scale: 0.7 }
          : BASE_POSITIONS[s.toIdx];

        // Runner position — straight line from fromPos to toPos
        const runX = fromPos.x + (toPos.x - fromPos.x) * t;
        const runY = fromPos.y + (toPos.y - fromPos.y) * t;
        const scale = fromPos.scale + (toPos.scale - fromPos.scale) * t;
        drawRunner(ctx, runX, runY, PLAYER_RUNNER_COLOR, scale);

        // Animation finished — resolve the steal (advance runner or out)
        if (t >= 1 && !s.resolved) {
          s.resolved = true;
          const leadIdx = s.fromIdx;
          const safe = s.willBeSafe;
          if (safe) {
            setGame((g) => {
              const newBases = [...g.bases];
              newBases[leadIdx] = false;
              let runsScored = 0;
              if (leadIdx === 2) {
                runsScored = 1;  // stole home
              } else {
                newBases[leadIdx + 1] = true;
              }
              return {
                ...g,
                bases: newBases,
                playerScore: g.playerScore + runsScored,
              };
            });
            const baseNames = ['second', 'third', 'home'];
            setSwingResult({
              type: 'steal-safe',
              description: leadIdx === 2 ? 'Stole HOME! Run scored!' : `Stole ${baseNames[leadIdx]}!`,
            });
          } else {
            setGame((g) => {
              const newBases = [...g.bases];
              newBases[leadIdx] = false;
              const outs = g.outs + 1;
              // A caught-stealing can be the 3rd out — end the half if so.
              if (outs >= 3) {
                return { ...g, bases: newBases, outs, phase: GAME_PHASES.HALF_INNING_OVER };
              }
              return { ...g, bases: newBases, outs };
            });
            setSwingResult({
              type: 'steal-out',
              description: 'Caught stealing — out!',
            });
          }
          // Clear the steal anim a moment later so the result message has time
          // to show without the ball lingering on screen.
          setTimeout(() => {
            stealAnimRef.current = null;
            setSwingResult(null);
          }, 1200);
        }
      }

      // 5. Batter's box / strike-zone target — floats over home plate during
      // batting AND while you're pitching (defense).
      if (
        game.phase === GAME_PHASES.BATTING ||
        game.phase === GAME_PHASES.PITCH_INCOMING ||
        game.phase === GAME_PHASES.SWING_RESULT ||
        game.phase === GAME_PHASES.AI_BATTING
      ) {
        drawStrikeZone(ctx);
      }

      // 5b. Your pitch target (defense) — red crosshair where the ball will aim.
      if (game.phase === GAME_PHASES.AI_BATTING) {
        const tgt = pitchTargetRef.current;
        const tx = ZONE.cx + tgt.x * (ZONE.w / 2);
        const ty = ZONE.cy + tgt.y * (ZONE.h / 2);
        ctx.save();
        ctx.strokeStyle = '#FF5050';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(tx, ty, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(tx - 13, ty); ctx.lineTo(tx + 13, ty);
        ctx.moveTo(tx, ty - 13); ctx.lineTo(tx, ty + 13);
        ctx.stroke();
        ctx.restore();
      }

      // 6. Ball in flight (drawn before batter so batter obscures ball if it passes behind him)
      if (pitchRef.current) {
        const p = pitchRef.current;
        const t = Math.min(1, (Date.now() - p.startTime) / p.duration);
        const ball = computeBallAt(p.pitch, t);
        drawLandingMarker(ctx, ball.land.x, ball.land.y, t);
        if (p.pitch.fireball) {
          // Flaming pitch — drawn right on the field, no overlay.
          const fdx = ball.land.x - MOUND.x, fdy = ball.land.y - MOUND.y;
          const fmag = Math.hypot(fdx, fdy) || 1;
          drawFireball(ctx, ball.x, ball.y, ball.size + 4, fdx / fmag, fdy / fmag, (Date.now() % 120) / 120);
        } else {
          drawBall(ctx, ball.x, ball.y, ball.size);
        }
        if (t >= 1 && !p.resolved) {
          p.resolved = true;
          pitchRef.current = null;
          if (p.pitch.defense) resolveDefensePitch(p.defResult);
          else if (p.pitch.isStrike) resolveStrike(p.pitch.fireball);
          else resolveBall();
        }
      }

      // 6b. Hit ball — launched from the contact point on a parabolic arc when
      // the batter makes contact. Clears itself after the trajectory completes.
      if (hitBallRef.current) {
        const h = hitBallRef.current;
        const elapsed = Date.now() - h.startTime;
        if (elapsed >= 0) {
          const t = Math.min(1, elapsed / h.duration);
          const ball = computeHitBallAt(h.traj, t);
          drawBall(ctx, ball.x, ball.y, ball.size);
          if (t >= 1) hitBallRef.current = null;
        }
      }

      // 7. Batter (big foreground character)
      // Compute swing progress (null = idle, 0..1 = mid-swing).
      let batT = null;
      if (batRef.current) {
        const bt = (Date.now() - batRef.current.startTime) / batRef.current.duration;
        if (bt >= 1) {
          batRef.current = null;
          batT = null;
        } else {
          batT = bt;
        }
      }
      // Sprite-based renderer when REAL art is loaded. Falls back to the
      // canvas-math drawBatter() if:
      //   - sprites haven't loaded yet (first paint), OR
      //   - sprites couldn't be fetched (placeholder fallback engaged), unless
      //     the user passed ?sprites=placeholders to preview the placeholders.
      // This means dropping real PNGs into public/sprites/batter/ is the only
      // step needed to switch from the canvas batter to the sprite batter.
      const defending = game.phase === GAME_PHASES.AI_BATTING;
      const sprites = batterSpritesRef.current;
      let drewWithSprites = false;
      // Both teams use the same healthy character and swing animation. The
      // opponent version swaps only the blue uniform pixels to red.
      if (sprites && sprites.ready && (!sprites.usingPlaceholders || showPlaceholders)) {
        drewWithSprites = drawBatterSprite(ctx, sprites, batT, defending);
      }
      if (!drewWithSprites) {
        drawBatter(
          ctx,
          defending ? OPP_COLOR : (profile.teamColor?.primary || '#1f3a93'),
          batT,
          defending ? 'OPP' : profile.teamName
        );
      }

      // (Corner bases-inset removed — base runners now live on the jumbotron)

      // 8. Catcher + steal throw — drawn AFTER the batter so they're visible
      // (the huge batter sprite would otherwise cover the home-plate area
      // where the catcher stands and where the throw originates).
      if (stealAnimRef.current) {
        const s = stealAnimRef.current;
        const t = Math.min(1, (Date.now() - s.startTime) / s.duration);
        const toPos = s.toIdx === 3
          ? { x: PLATE.x, y: PLATE.y - 10 }
          : BASE_POSITIONS[s.toIdx];

        // Catcher stays visible the whole steal
        drawCatcher(ctx);

        // Throw ball — starts at the catcher's glove, arcs to the target base
        const throwOriginX = PLATE.x + 24;   // catcher's glove
        const throwOriginY = PLATE.y - 30;
        const ballX = throwOriginX + (toPos.x - throwOriginX) * t;
        const arcMidY = Math.min(throwOriginY, toPos.y) - 50;
        const u = 1 - t;
        const ballY = u * u * throwOriginY + 2 * u * t * arcMidY + t * t * toPos.y;
        drawBall(ctx, ballX, ballY, 8);  // bigger than normal so it's easy to see
      }

      rafRef.current = requestAnimationFrame(render);
    };
    rafRef.current = requestAnimationFrame(render);

    return () => {
      alive = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // Jumbotron reads live game state — re-capture the render closure whenever
    // any displayed value changes so the scoreboard stays in sync.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    game.phase, game.bases, profile.teamColor, halloween, winter,
    game.playerScore, game.aiScore, game.inning, game.isTopHalf,
    game.balls, game.strikes, game.outs, game.fireballs,
  ]);

  // ---- Pitch & swing ----

  function throwPitch() {
    // The CPU pitcher throws Fireballs too — but ONLY ones it has earned by
    // striking you out (same rule as yours). Most likely at two strikes when
    // it's going for the K.
    const fireballChance = game.strikes >= 2 ? 0.45 : 0.08;
    let pitch;
    if (game.cpuFireballs > 0 && Math.random() < fireballChance) {
      setGame((g) => ({ ...g, cpuFireballs: Math.max(0, g.cpuFireballs - 1) }));
      pitch = {
        type: 'Fireball',
        x: (Math.random() - 0.5) * 1.0,
        y: (Math.random() - 0.5) * 1.0,
        isStrike: true,          // always in the zone — you have to deal with it
        speed: 1,
        speedMul: 0.34,          // twice as fast as a fastball
        breakX: 0,
        breakY: 0,
        fireball: true,
      };
    } else {
      pitch = generatePitch(teamAvg);
    }
    const duration = pitchDurationMs(teamAvg, pitch.speedMul, game.difficulty);
    pitchRef.current = { pitch, startTime: Date.now(), duration, resolved: false };
    hitBallRef.current = null;  // clear any leftover hit-ball animation from the previous pitch
    fielderChaseRef.current = null;  // and snap fielders back home
    stealAnimRef.current = null;     // and clear any lingering steal anim
    setGame((g) => ({ ...g, phase: GAME_PHASES.PITCH_INCOMING, pitchLocation: pitch }));
  }

  // STEAL — the lead runner sprints toward the next base while the catcher
  // throws to try and gun them down. Animates over ~1000ms, then resolves to
  // safe (advance) or out (remove + out++). 50/50 odds.
  const handleSteal = useCallback(() => {
    if (game.phase !== GAME_PHASES.PITCH_INCOMING) return;
    if (stealAnimRef.current) return;  // already stealing — ignore extra clicks
    let leadIdx = -1;
    for (let i = 2; i >= 0; i--) {
      if (game.bases[i]) { leadIdx = i; break; }
    }
    if (leadIdx === -1) return;

    const safe = Math.random() < 0.50;
    stealAnimRef.current = {
      startTime: Date.now(),
      duration: 1000,    // runner sprint + catcher throw both finish at the same time
      fromIdx: leadIdx,
      toIdx: leadIdx + 1,  // 0→1, 1→2, 2→3 (3 means home)
      willBeSafe: safe,
      resolved: false,
    };
  }, [game.phase, game.bases]);

  const handleSwing = useCallback(() => {
    if (game.phase !== GAME_PHASES.PITCH_INCOMING) return;
    const p = pitchRef.current;
    if (!p || p.resolved) return;

    const t = (Date.now() - p.startTime) / p.duration;
    // Sweet spot stays at 0.92; harder levels narrow the timing window.
    const rawOffset = t - 0.92;
    const timing = swingTiming(rawOffset, game.difficulty);

    batRef.current = { startTime: Date.now(), duration: 520 };  // 2× slower so the 8 frames read clearly
    p.resolved = true;
    pitchRef.current = null;

    const swing = resolveBattingSwing(
      timing, p.pitch, currentBatter, swingType, game.diamondBatUses, diamondBatEquipped
    );
    const result = swing.result;
    setGame((g) => ({ ...g, diamondBatUses: swing.diamondBatUses }));
    if (swing.usedDiamondBat && swing.diamondBatUses === 0) setDiamondBatEquipped(false);
    // If contact was made (any non-miss result), launch the ball on a hit
    // trajectory so the player sees the ball get hit, not just disappear.
    // The trajectory starts ~150ms after the swing begins so it lines up
    // with the bat reaching the contact point.
    if (result.type === 'miss') {
      // Swing-and-miss — the ball keeps going past the batter into the
      // catcher's mitt instead of vanishing. Uses the same hit-ball animator
      // since it's just a ball on a trajectory.
      const pitchLand = computeLanding(p.pitch);
      const missTraj = buildMissTrajectory(pitchLand);
      hitBallRef.current = {
        startTime: Date.now(),
        duration: missTraj.duration,
        traj: missTraj,
      };
    } else {
      const traj = buildHitTrajectory(result.type);
      const ballStart = Date.now() + 150;
      hitBallRef.current = {
        startTime: ballStart,
        duration: traj.duration,
        traj,
      };
      // Send the closer middle infielder after the ball.
      // Skip the chase for home runs and fouls — those balls are gone.
      if (result.type !== 'homerun' && result.type !== 'foul') {
        const ssDist = Math.hypot(traj.target.x - SHORTSTOP_HOME.x, traj.target.y - SHORTSTOP_HOME.y);
        const sbDist = Math.hypot(traj.target.x - SECOND_BASE_HOME.x, traj.target.y - SECOND_BASE_HOME.y);
        const who = ssDist <= sbDist ? 'ss' : '2b';
        fielderChaseRef.current = {
          who,
          target: { x: traj.target.x, y: traj.target.y },
          // Fielder reaches the ball at the same time the ball lands
          chaseStart: ballStart,
          chaseEnd: ballStart + traj.duration,
          returnEnd: ballStart + traj.duration + 800,  // 800ms to jog back home
        };
      }
    }
    // Timing feedback on every swing — always show direction
    const isHit = result.bases > 0;
    if (rawOffset < -0.15) result.timingHint = 'Way too early!';
    else if (rawOffset < -0.05) result.timingHint = 'A little early';
    else if (rawOffset < 0 && !isHit) result.timingHint = 'Slightly early';
    else if (rawOffset > 0.15) result.timingHint = 'Way too late!';
    else if (rawOffset > 0.05) result.timingHint = 'A little late';
    else if (rawOffset > 0 && !isHit) result.timingHint = 'Slightly late';
    else if (isHit) result.timingHint = 'Great timing!';
    else result.timingHint = rawOffset <= 0 ? 'Slightly early' : 'Slightly late';
    // How far the ball flew. Home runs clear the wall (309+ ft); other hits
    // land in the yard. Fouls and outs off contact still get a distance so
    // the kid always sees how far he hit it.
    result.distanceFt = hitDistanceFt(result.type);
    setSwingResult(result);

    if (result.type === 'miss') {
      const wasThirdStrike = game.strikes >= 2;
      if (wasThirdStrike) {
        result.description = 'Strike three — you\'re out!';
      }
      // Count the strike in game state but keep the swing result
      // (with timing hint) visible — no second overlay
      setGame((g) => {
        const newStrikes = g.strikes + 1;
        if (newStrikes >= 3) {
          // Don't count the out here — afterPlay(true) counts it so the out
          // total and the half-over check happen in one atomic update.
          // The CPU banks a Fireball for striking you out — unless it spent
          // a fireball on this very pitch (no free refills).
          const cpuEarn = p.pitch.fireball ? 0 : 1;
          return { ...g, strikes: 0, balls: 0, cpuFireballs: g.cpuFireballs + cpuEarn, phase: GAME_PHASES.SWING_RESULT };
        }
        return { ...g, strikes: newStrikes, phase: GAME_PHASES.SWING_RESULT };
      });
      setTimeout(() => {
        setSwingResult(null);
        if (wasThirdStrike) {
          afterPlay(true);
        } else {
          setGame((g) => ({ ...g, phase: GAME_PHASES.BATTING }));
        }
      }, wasThirdStrike ? 1800 : 1500);
      return;
    }
    if (result.type === 'foul') {
      setGame((g) => ({
        ...g,
        strikes: Math.min(g.strikes + 1, 2),
        phase: GAME_PHASES.SWING_RESULT,
      }));
      setTimeout(() => {
        setSwingResult(null);
        setGame((g) => ({ ...g, phase: GAME_PHASES.BATTING }));
      }, 1500);
      return;
    }
    if (result.isOut) {
      // Out — no points; the average doesn't drop. afterPlay(true) counts the out.
      setGame((g) => ({ ...g, phase: GAME_PHASES.SWING_RESULT }));
      setTimeout(() => { setSwingResult(null); afterPlay(true); }, 1800);
      return;
    }
    // Hit — add points by type (single 10, double 20, triple 30, HR 60)
    recordHit(currentBatter, result.type);
    setGame((g) => {
      const { newBases, runs } = advanceRunners(g.bases, result.bases);
      return {
        ...g,
        bases: newBases,
        playerScore: g.playerScore + runs,
        phase: GAME_PHASES.SWING_RESULT,
        lastPlayDescription: result.description + (runs > 0 ? ` ${runs} run${runs > 1 ? 's' : ''} scored!` : ''),
      };
    });
    setTimeout(() => { setSwingResult(null); afterPlay(); }, 2200);
  }, [game.phase, game.strikes, game.diamondBatUses, game.difficulty, currentBatter, swingType, diamondBatEquipped, recordHit]);

  function resolveStrike(wasFireball) {
    setGame((g) => {
      const newStrikes = g.strikes + 1;
      if (newStrikes >= 3) {
        // Strikeout — no points; afterPlay(true) counts the out.
        // The CPU banks a Fireball for striking you out — unless it spent
        // a fireball on this very pitch (no free refills).
        setSwingResult({ type: 'miss', description: 'STRIKE THREE — YOU\'RE OUT!' });
        setTimeout(() => {
          setSwingResult(null);
          afterPlay(true);
        }, 1400);
        return { ...g, strikes: 0, balls: 0, cpuFireballs: g.cpuFireballs + (wasFireball ? 0 : 1), phase: GAME_PHASES.SWING_RESULT };
      }
      setSwingResult({ type: 'strike', description: 'Strike!' });
      setTimeout(() => setSwingResult(null), 900);
      return { ...g, strikes: newStrikes, phase: GAME_PHASES.BATTING };
    });
  }

  function resolveBall() {
    setGame((g) => {
      const newBalls = g.balls + 1;
      if (newBalls >= 4) {
        const { newBases, runs } = advanceRunners(g.bases, 1);
        setSwingResult({ type: 'walk', description: 'Ball four — take your base!' });
        setTimeout(() => { setSwingResult(null); afterPlay(); }, 1500);
        return {
          ...g,
          balls: 0,
          strikes: 0,
          bases: newBases,
          playerScore: g.playerScore + runs,
          phase: GAME_PHASES.SWING_RESULT,
        };
      }
      setSwingResult({ type: 'ball', description: 'Ball!' });
      setTimeout(() => setSwingResult(null), 800);
      return { ...g, balls: newBalls, phase: GAME_PHASES.BATTING };
    });
  }

  function afterPlay(wasOut = false) {
    setGame((prev) => {
      // Count this play's out HERE, in the same update that decides whether the
      // half is over. Doing both in one atomic update avoids a race where the
      // out was set in a separate setGame and hadn't landed yet — that race was
      // why it took ~5 outs to switch sides instead of 3.
      const outs = prev.outs + (wasOut ? 1 : 0);
      if (outs >= 3) {
        return { ...prev, outs, phase: GAME_PHASES.HALF_INNING_OVER };
      }
      // Show Did You Know between batters
      setDidYouKnow(getRandomFact());
      return {
        ...prev,
        outs,
        currentBatterIndex: prev.currentBatterIndex + 1,
        strikes: 0,
        balls: 0,
        phase: GAME_PHASES.DID_YOU_KNOW,
      };
    });
  }

  function closeDidYouKnow() {
    setDidYouKnow(null);
    setGame((g) => ({ ...g, phase: GAME_PHASES.BATTING }));
  }

  // ---- Half-inning transitions ----

  function startAiHalfInning() {
    setDefBatter(1);
    pitchTargetRef.current = { x: 0, y: 0 };
    setGame((g) => ({ ...g, phase: GAME_PHASES.AI_BATTING, isTopHalf: false, outs: 0, bases: [false, false, false], strikes: 0, balls: 0 }));
  }

  // Tap the strike zone (or just around it) to place where your pitch aims.
  function placePitchTarget(e) {
    const canvas = canvasRef.current;
    if (!canvas || pitchRef.current) return;  // can't move the target mid-pitch
    const rect = canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) * (CW / rect.width);
    const py = (e.clientY - rect.top) * (CH / rect.height);
    const zx = (px - ZONE.cx) / (ZONE.w / 2);
    const zy = (py - ZONE.cy) / (ZONE.h / 2);
    // Ignore taps nowhere near the zone; clamp the rest so "just outside"
    // stays reachable (that's how you make batters chase).
    if (Math.abs(zx) > 2.4 || Math.abs(zy) > 2.4) return;
    pitchTargetRef.current = {
      x: Math.max(-1.6, Math.min(1.6, zx)),
      y: Math.max(-1.6, Math.min(1.6, zy)),
    };
  }

  // Throw the chosen pitch at the chosen spot. The outcome is decided now;
  // the ball animates in, then resolveDefensePitch applies it.
  function throwDefensePitch() {
    if (pitchRef.current) return;
    if (game.outs >= 3) return;
    const prof = PLAYER_PITCH_TYPES[pitchSel];
    const target = pitchTargetRef.current;
    const breakDir = Math.random() < 0.5 ? -1 : 1;
    const pitch = {
      type: pitchSel,
      x: target.x,
      y: target.y,
      isStrike: Math.abs(target.x) <= 1 && Math.abs(target.y) <= 1,
      speedMul: prof.speedMul,
      breakX: prof.breakX * breakDir,
      breakY: prof.breakY,
      defense: true,
    };
    if (!pitcherJuice(game)) return;
    const result = calculateDefensePitchResult(pitchSel, target, game.difficulty);
    launchPitch(pitch, result);
  }

  function launchPitch(pitch, result) {
    const duration = defensePitchDuration(game, pitch.speedMul);
    if (!duration || pitchRef.current || game.outs >= 3) return;
    setGame(g => spendJuice(g, pitch.type));
    hitBallRef.current = null;
    fielderChaseRef.current = null;
    pitchRef.current = { pitch, startTime: Date.now(), duration, resolved: false, defResult: result };
    setDefPitchLive(true);
  }

  // Apply the pre-rolled result once the ball reaches the plate.
  function resolveDefensePitch(result) {
    setDefPitchLive(false);
    const contact = ['single', 'double', 'homerun', 'groundout', 'flyout', 'foul'].includes(result.kind);
    if (contact || result.kind === 'strike-swinging') {
      batRef.current = { startTime: Date.now(), duration: 520 };  // opponent swings
    }
    // Ball flies off the bat for real contact (not fouls — those go backwards).
    if (contact && result.kind !== 'foul') {
      const traj = buildHitTrajectory(result.kind);
      const ballStart = Date.now() + 150;
      hitBallRef.current = { startTime: ballStart, duration: traj.duration, traj };
      if (result.kind !== 'homerun') {
        const ssDist = Math.hypot(traj.target.x - SHORTSTOP_HOME.x, traj.target.y - SHORTSTOP_HOME.y);
        const sbDist = Math.hypot(traj.target.x - SECOND_BASE_HOME.x, traj.target.y - SECOND_BASE_HOME.y);
        const who = ssDist <= sbDist ? 'ss' : '2b';
        fielderChaseRef.current = {
          who,
          target: { x: traj.target.x, y: traj.target.y },
          chaseStart: ballStart,
          chaseEnd: ballStart + traj.duration,
          returnEnd: ballStart + traj.duration + 800,
        };
      }
    }

    // Compute the play's effect from the CURRENT state (the render-loop
    // closure is fresh per pitch), THEN commit it. Deciding "half over?"
    // inside the setGame updater doesn't work — React runs the updater
    // later, so the check always saw stale outs and the inning never ended.
    let { strikes, balls, outs, aiScore, fireballs } = game;
    let bases = [...game.bases];
    let nextBatter = false;
    let desc = result.description;

    if (result.kind === 'ball') {
      balls += 1;
      if (balls >= 4) {
        const adv = advanceRunners(bases, 1);
        bases = adv.newBases;
        aiScore += adv.runs;
        desc = 'Ball four — the batter walks.';
        balls = 0; strikes = 0; nextBatter = true;
      }
    } else if (result.kind === 'strike-swinging' || result.kind === 'strike-looking' || result.kind === 'foul') {
      if (result.kind === 'foul') {
        if (strikes < 2) strikes += 1;  // foul never strikes you out
      } else {
        strikes += 1;
      }
      if (strikes >= 3) {
        outs += 1;
        if (result.noBank) {
          // K finished with a spent fireball — no free fireball back.
          desc = 'STRIKE THREE — blown away by the fireball! 🔥';
        } else {
          fireballs += 1;  // strikeout by your defense banks a Fireball
          desc = 'STRIKE THREE! He\'s out — you earned a Fireball! 🔥';
        }
        balls = 0; strikes = 0; nextBatter = true;
      }
    } else if (result.kind === 'groundout' || result.kind === 'flyout') {
      outs += 1;
      balls = 0; strikes = 0; nextBatter = true;
    } else {
      // A hit: single 1, double 2, homerun 4
      const nBases = result.kind === 'single' ? 1 : result.kind === 'double' ? 2 : 4;
      const adv = advanceRunners(bases, nBases);
      bases = adv.newBases;
      aiScore += adv.runs;
      balls = 0; strikes = 0; nextBatter = true;
    }

    const halfOver = outs >= 3;
    setGame((g) => ({ ...g, strikes, balls, outs, bases, aiScore, fireballs }));

    setSwingResult({ type: result.kind, description: desc });
    setTimeout(() => setSwingResult(null), 1400);
    if (nextBatter && !halfOver) setDefBatter((n) => n + 1);
    if (halfOver) setTimeout(() => finishAiHalf(), 1500);
  }

  // Spend a Fireball: a flaming 2x-speed pitch the batter can't touch.
  // Worth ONE guaranteed strike (not an automatic strikeout) — save them up
  // or use them to finish a batter off at two strikes.
  function throwFireball() {
    if (pitchRef.current) return;
    if (game.fireballs <= 0 || game.outs >= 3) return;
    // Aims at your crosshair but always stays in the zone — a fireball never misses.
    const target = pitchTargetRef.current;
    const pitch = {
      type: 'Fireball',
      x: Math.max(-0.8, Math.min(0.8, target.x)),
      y: Math.max(-0.8, Math.min(0.8, target.y)),
      isStrike: true,
      speedMul: 0.34,   // twice as fast as a fastball
      breakX: 0,
      breakY: 0,
      defense: true,
      fireball: true,
    };
    const result = {
      kind: 'strike-swinging',
      description: '🔥 FIREBALL — way too fast! Strike!',
      noBank: true,  // a K finished with a fireball doesn't earn a fireball back
    };
    launchPitch(pitch, result);
  }

  function finishAiHalf() {
    setGame((prev) => {
      const mercy = prev.inning >= 1 && checkMercyRule(prev.playerScore, prev.aiScore);
      // Study break after every full inning (both halves complete)
      const breakNum = prev.studyBreakNumber + 1;
      setStudyQuestions(getStudyQuestions(5));
      return {
        ...prev,
        isTopHalf: true,
        outs: 0,
        bases: [false, false, false],
        strikes: 0,
        balls: 0,
        currentBatterIndex: prev.currentBatterIndex, // keep rotation
        studyBreakNumber: breakNum,
        phase: GAME_PHASES.STUDY_BREAK,
        _mercy: mercy,
      };
    });
  }

  function handleStudyTokenEarned(amount) {
    earnedTokensRef.current += amount;
    const totalEarned = earnedTokensRef.current;
    onTokenReward?.(tokenRewardId, totalEarned);
    setGame((prev) => ({ ...prev, tokensEarned: totalEarned }));
  }

  function handleStudyBreakComplete(results) {
    const correctCount = results.filter((r) => r.correct).length;
    const coinsFromBreak = correctCount * 10;

    // The fifth answer already credited its token. Carry only the remaining
    // streak forward; leaving the quiz must not pay those tokens again.
    const { streak } = getStudyTokenProgress(game.tokenStreak || 0, results);

    setGame((prev) => {
      const newResults = [...prev.studyBreakResults, { correct: correctCount, total: results.length }];
      const newCoins = prev.coinsEarned + coinsFromBreak;
      const tokenPatch = { tokenStreak: streak };
      const nextPhase = getPostStudyPhase(prev, correctCount);

      if (nextPhase === GAME_PHASES.BONUS_ROUND) {
        setStudyQuestions(null);
        return {
          ...prev,
          ...tokenPatch,
          coinsEarned: newCoins,
          studyBreakResults: newResults,
          phase: GAME_PHASES.BONUS_ROUND,
        };
      }
      if (nextPhase === GAME_PHASES.GAME_OVER) {
        setStudyQuestions(null);
        return {
          ...prev,
          ...tokenPatch,
          coinsEarned: newCoins,
          studyBreakResults: newResults,
          phase: GAME_PHASES.GAME_OVER,
        };
      }
      setStudyQuestions(null);
      return {
        ...prev,
        ...tokenPatch,
        inning: prev.inning + 1,
        totalInnings: Math.max(prev.totalInnings, prev.inning + 1),
        isTopHalf: true,
        outs: 0,
        bases: [false, false, false],
        strikes: 0,
        balls: 0,
        coinsEarned: newCoins,
        studyBreakResults: newResults,
        phase: GAME_PHASES.BATTING,
      };
    });
  }

  function handleBonusComplete(bonusCoins, streak) {
    setGame((prev) => ({
      ...prev,
      coinsEarned: prev.coinsEarned + bonusCoins,
      tokenStreak: streak ?? prev.tokenStreak,
      phase: GAME_PHASES.GAME_OVER,
    }));
  }

  // Exit button opens a little dialog with two choices:
  //   Save  → keep the hits/at-bats earned so far, then go to My Team stats
  //   Close → never mind, dismiss and keep playing this at-bat
  function pauseGame() {
    if (settledRef.current || pitchRef.current || stealAnimRef.current) return;
    settledRef.current = true;
    onPause({
      round: matchup.round, seasonNumber: matchup.seasonNumber, opponentId: matchup.opponent.id,
      game, tokenRewardId, swingType, diamondBatEquipped, pitchSel, defBatter,
      pitchTarget: pitchTargetRef.current, battingStats: battingStatsRef.current,
    });
  }

  function openExitDialog() {
    setShowExitDialog(true);
  }

  function handleExitSave() {
    if (settledRef.current) return;
    settledRef.current = true;
    setShowExitDialog(false);
    onSaveAndExit(battingStatsRef.current, game.fireballs, game.coinsEarned, game.tokensEarned, game.diamondBatUses, tokenRewardId);
  }

  function handleExitClose() {
    setShowExitDialog(false);
  }

  function handleGameOver() {
    if (settledRef.current) return;
    settledRef.current = true;
    onGameEnd({
      playoff: matchup.playoff,
      leagueRound: matchup.round,
      seasonNumber: matchup.seasonNumber,
      opponentId: matchup.opponent.id,
      playerScore: game.playerScore,
      aiScore: game.aiScore,
      coinsEarned: game.coinsEarned,
      studyBreakResults: game.studyBreakResults,
      won: game.playerScore > game.aiScore,
      battingStats: battingStatsRef.current,  // { [playerId]: { ab, hits } }
      fireballs: game.fireballs,
      diamondBatUses: game.diamondBatUses,
      tokensEarned: game.tokensEarned,
      tokenRewardId,
    });
  }

  // ---- Alt screens ----

  if (game.phase === GAME_PHASES.STUDY_BREAK && studyQuestions) {
    return (
      <StudyBreak
        key={game.studyBreakNumber}
        questions={studyQuestions}
        breakNumber={game.studyBreakNumber}
        startingStreak={game.tokenStreak}
        tokenBalance={profile.tokens || 0}
        onTokenEarned={handleStudyTokenEarned}
        onComplete={handleStudyBreakComplete}
      />
    );
  }

  if (game.phase === GAME_PHASES.BONUS_ROUND) {
    return <BonusRound onComplete={handleBonusComplete} startingStreak={game.tokenStreak} tokenBalance={profile.tokens || 0} onTokenEarned={handleStudyTokenEarned} />;
  }

  if (game.phase === GAME_PHASES.GAME_OVER) {
    const won = game.playerScore > game.aiScore;
    return (
      <div className={`game-over-screen ${halloween && won ? 'halloween-victory' : ''}`}>
        <WinFireworks season={season} won={won} />
        <div className="game-over-card">
          <h1 className={won ? 'win-text' : 'loss-text'}>
            {won ? 'YOU WIN!' : game.playerScore === game.aiScore ? 'TIE GAME!' : 'GAME OVER'}
          </h1>
          <div className="final-score">
            <div className="score-team">
              <span className="score-label">The {profile.teamName}</span>
              <span className="score-number big">{game.playerScore}</span>
            </div>
            <span className="score-vs">vs</span>
            <div className="score-team">
              <span className="score-label">{matchup.opponent.name}</span>
              <span className="score-number">{game.aiScore}</span>
            </div>
          </div>
          <div className="coins-earned">
            <span className="coin-icon big">&#x1FA99;</span>
            <span className="coins-text">+{game.coinsEarned} Scholar Coins</span>
          </div>
          {game.tokensEarned > 0 && <p className="game-tokens-earned">🎟️ {game.tokensEarned} {game.tokensEarned === 1 ? 'token earned' : 'tokens earned'} and saved!</p>}
          <button className="btn btn-primary btn-big" onClick={handleGameOver}>
            {matchup.playoff || matchup.day === matchup.totalGames ? 'View Playoffs' : 'Back to Home'}
          </button>
        </div>
      </div>
    );
  }

  if (game.phase === GAME_PHASES.HALF_INNING_OVER) {
    return (
      <div className="inning-break-screen">
        <div className="inning-break-card">
          <h2>End of Half Inning</h2>
          <p className="inning-sub">
            {game.isTopHalf ? 'Your offense is done. Opponent is up next.' : 'Opponent done batting.'}
          </p>
          <div className="final-score">
            <div className="score-team">
              <span className="score-label">You</span>
              <span className="score-number">{game.playerScore}</span>
            </div>
            <span className="score-vs">-</span>
            <div className="score-team">
              <span className="score-label">Opp</span>
              <span className="score-number">{game.aiScore}</span>
            </div>
          </div>
          <button className="btn btn-primary btn-big" onClick={startAiHalfInning}>
            {game.isTopHalf ? 'Take the field \u2192' : 'Continue'}
          </button>
        </div>
      </div>
    );
  }

  // ---- Main game UI (batting AND pitching share the same layout) ----

  const pitchReady = game.phase === GAME_PHASES.BATTING;
  const pitchLive = game.phase === GAME_PHASES.PITCH_INCOMING;
  const defending = game.phase === GAME_PHASES.AI_BATTING;
  const defensePitchLive = defending && defPitchLive;
  const juice = pitcherJuice(game);
  const needsPitcher = defending && !defPitchLive && !juice && game.outs < 3;

  return (
    <div className="game-screen v2">
      {/* Scoreboard now lives ON the field \u2014 drawn as the jumbotron inside the
          canvas (see drawJumbotron). No separate HTML scoreboard bar. */}

      {/* Phase banner */}
      <div className={`phase-banner ${defending ? 'pitching' : 'batting'}`}>
        {needsPitcher ? 'OUT OF JUICE — CHANGE PITCHERS' : defending ? 'YOU’RE PITCHING — TAP THE ZONE TO AIM' : 'YOU’RE BATTING'}
      </div>
      <div className="inning-progress">{matchup.playoff && `${matchup.stage} · Game ${matchup.day} · `}Inning {game.inning} of {game.totalInnings} · {getGameDifficulty({ gameDifficulty: game.difficulty }).label}</div>

      {/* Field scene */}
      <div className="field-wrap">
        <canvas
          ref={canvasRef}
          width={CW}
          height={CH}
          className="game-field v2"
          onClick={pitchLive ? handleSwing : (defending ? placePitchTarget : undefined)}
        />
        {defending && (
          <div className="juice-meter" role="meter" aria-label="Juice" aria-valuemin={0}
            aria-valuemax={100} aria-valuenow={Math.ceil(juice * 100)}>
            Juice
            <span className="juice-track"><i style={{ height: `${juice * 100}%` }} /></span>
            <small>{Math.ceil(juice * 100)}%</small>
          </div>
        )}
        {swingResult && (
          <div className={`swing-result ${swingResult.type}`}>
            {swingResult.description}
            {swingResult.type !== 'miss' && swingResult.distanceFt != null && (
              <div className="hit-distance">{swingResult.distanceFt} feet</div>
            )}
            {swingResult.timingHint && (
              <div className="timing-hint">{swingResult.timingHint}</div>
            )}
          </div>
        )}
      </div>

      {/* Who's up — your batter when batting, the opponent when pitching */}
      <div className="batter-info">
        {defending ? (
          <>
            <span className="batter-name">{matchup.opponent.name} <strong>#{defBatter}</strong></span>
            <span className="batter-stat">{'\u{1F525}'} {game.fireballs}</span>
          </>
        ) : (
          <>
            <span className="batter-name">Now batting: <strong>{currentBatter.name}</strong></span>
            <span className="batter-stat">BAT {currentBatter.batting}</span>
          </>
        )}
      </div>

      {defending && <div className="pitcher-label">Pitcher · <strong>{currentPitcher(game)?.name}</strong> · {game.pitchesThrown || 0}/{pitchLimit(game, pitchSel)} pitches</div>}
      {needsPitcher ? (
        <label className="relief-picker">
          Choose a fresh pitcher
          <select value="" onChange={event => {
            const id = event.target.value;
            setGame(g => changePitcher(g, id));
          }}>
            <option value="" disabled>Pick a teammate…</option>
            {reliefPitchers(game).map(p => <option key={p.id} value={p.id}>{p.name} · Pitching {p.pitching}</option>)}
          </select>
        </label>
      ) : <div className={defending ? 'swing-types pitch-types' : 'swing-types'}>
        {(defending ? PITCH_SEL_TYPES : SWING_TYPES).map((s) => {
          const active = defending ? pitchSel === s.id : swingType === s.id;
          return (
            <button
              key={s.id}
              className={`swing-type-btn ${active ? 'active' : ''}`}
              style={active ? { backgroundColor: s.color, color: '#fff' } : undefined}
              onClick={() => (defending ? setPitchSel(s.id) : setSwingType(s.id))}
              disabled={defending ? defensePitchLive : pitchLive}
            >
              {s.label}
            </button>
          );
        })}
      </div>}

      {!defending && (
        <div className="diamond-bat-bar">
          <button
            className={`diamond-bat-btn ${diamondBatEquipped && game.diamondBatUses > 0 ? 'equipped' : ''}`}
            aria-pressed={diamondBatEquipped && game.diamondBatUses > 0}
            disabled={!pitchReady || game.diamondBatUses === 0}
            onClick={() => setDiamondBatEquipped((equipped) => !equipped)}
          >
            💎 Diamond Bat · {game.diamondBatUses} {game.diamondBatUses === 1 ? 'use' : 'uses'}
            {diamondBatEquipped && game.diamondBatUses > 0 ? ' · ON' : ''}
          </button>
          <p>
            {game.diamondBatUses === 0
              ? 'Hit a home run with your regular bat to earn 2 uses.'
              : diamondBatEquipped
                ? 'Fair contact is a home run. Fouls stay foul. Every swing uses a turn.'
                : 'Tap to equip before the pitch. Every swing uses a turn, even a miss.'}
          </p>
        </div>
      )}

      {/* Action */}
      <div className="game-controls">
        {pitchReady && (
          <button className="btn btn-pitch" onClick={throwPitch}>
            Pitch!
          </button>
        )}
        {pitchLive && (
          <>
            <button className="btn btn-swing" onClick={handleSwing}>
              {diamondBatEquipped && game.diamondBatUses > 0 ? '💎 DIAMOND SWING!' : 'SWING!'}
            </button>
            {/* Steal — only enabled when someone's on base */}
            {(game.bases[0] || game.bases[1] || game.bases[2]) && (
              <button
                className="btn btn-swing"
                style={{ backgroundColor: '#f39c12', marginLeft: 10 }}
                onClick={handleSteal}
              >
                STEAL!
              </button>
            )}
          </>
        )}
        {defending && !needsPitcher && (
          <>
            <button
              className="btn btn-pitch"
              onClick={throwDefensePitch}
              disabled={defensePitchLive || game.outs >= 3 || !juice}
            >
              Pitch!
            </button>
            {game.fireballs > 0 && (
              <button
                className="btn btn-swing"
                style={{ backgroundColor: '#e74c3c', marginTop: 8, animation: 'none' }}
                onClick={throwFireball}
                disabled={defensePitchLive || game.outs >= 3 || !juice}
              >
                {'\u{1F525}'} FIREBALL
              </button>
            )}
          </>
        )}
        {onPause && (pitchReady || (defending && !defPitchLive && game.outs < 3)) &&
          <button className="btn btn-pause-game" onClick={pauseGame}>Pause &amp; save</button>}
        <button className="btn btn-exit-game" onClick={openExitDialog}>
          &#8592; Exit
        </button>
      </div>

      {/* Coins HUD */}
      <div className="game-coins">
        <span className="coin-icon">&#x1FA99;</span> {game.coinsEarned}
        <span className="token-hud"> 🎟️ {profile.tokens || 0} tokens</span>
      </div>

      {/* Did You Know overlay */}
      {didYouKnow && (
        <DidYouKnowCard fact={didYouKnow} onClose={closeDidYouKnow} />
      )}

      {/* Exit dialog — Save (keep stats, go to My Team) or Close (keep playing) */}
      {showExitDialog && (
        <div className="exit-dialog-backdrop" onClick={handleExitClose}>
          <div className="exit-dialog" onClick={(e) => e.stopPropagation()}>
            <h2 className="exit-dialog-title">Leave the game?</h2>
            <p className="exit-dialog-text">
              <strong>Save</strong> keeps your hits and ends this game without a result. To come back between pitches, use Pause &amp; save instead.
              <br />
              <strong>Close</strong> goes back to your game.
            </p>
            <div className="exit-dialog-buttons">
              <button className="btn btn-exit-save" onClick={handleExitSave}>
                Save
              </button>
              <button className="btn btn-exit-close" onClick={handleExitClose}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Bases diamond drawn in top-right corner of canvas
// ---- Bonus Round (manual-advance version) ----
function BonusRound({ onComplete, startingStreak = 0, tokenBalance = 0, onTokenEarned }) {
  const [questions] = useState(() => {
    const pool = [...scienceQuestions.questions];
    return pool.sort(() => Math.random() - 0.5);
  });
  const [currentIdx, setCurrentIdx] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [coins, setCoins] = useState(0);
  const [selected, setSelected] = useState(null);
  const [showResult, setShowResult] = useState(false);
  const [answers, setAnswers] = useState([]);
  const answeredRef = useRef(false);
  const finishedRef = useRef(false);
  const tokenProgress = getStudyTokenProgress(startingStreak, answers);

  const current = questions[currentIdx];

  useEffect(() => {
    if (!current && !finishedRef.current) {
      finishedRef.current = true;
      onComplete(coins, tokenProgress.streak);
    }
  }, [current, coins, tokenProgress.streak, onComplete]);

  function handleAnswer(optionIdx) {
    if (answeredRef.current || finishedRef.current) return;
    answeredRef.current = true;
    setSelected(optionIdx);
    setShowResult(true);
    const isCorrect = optionIdx === current.answer;
    const nextAnswers = [...answers, { correct: isCorrect }];
    const nextProgress = getStudyTokenProgress(startingStreak, nextAnswers);
    setAnswers(nextAnswers);
    if (nextProgress.tokensEarned > tokenProgress.tokensEarned) onTokenEarned?.(1);
    if (isCorrect) setCoins((c) => c + 10);
    else setWrongCount((w) => w + 1);
  }

  function handleNext() {
    if (!answeredRef.current || finishedRef.current) return;
    const isCorrect = selected === current.answer;
    if (!isCorrect && wrongCount >= 3) {
      finishedRef.current = true;
      onComplete(coins, tokenProgress.streak);
      return;
    }
    setSelected(null);
    answeredRef.current = false;
    setShowResult(false);
    setCurrentIdx((i) => i + 1);
  }

  if (!current) {
    return null;
  }

  const isCorrect = selected === current.answer;
  const willEnd = showResult && !isCorrect && wrongCount >= 3;

  return (
    <div className="study-screen">
      <div className="study-card">
        <div className="bonus-header">
          <h2>Bonus Round!</h2>
          <p>Keep going until you get 3 wrong.</p>
          <StudyTokenStatus progress={tokenProgress} balance={tokenBalance} />
          <div className="bonus-status">
            <span className="coin-icon">&#x1FA99;</span> +{coins}
            <span className="wrong-count">
              {'\u274C'.repeat(wrongCount)}{'\u2B1C'.repeat(3 - wrongCount)}
            </span>
          </div>
        </div>
        <p className="study-question">{current.question}</p>
        <div className="study-options">
          {current.options.map((opt, i) => (
            <button
              key={i}
              className={`study-option ${showResult ? (i === current.answer ? 'correct' : i === selected ? 'wrong' : '') : ''}`}
              onClick={() => handleAnswer(i)}
              disabled={showResult}
            >
              <span className="option-letter">{String.fromCharCode(65 + i)}</span>
              {opt}
            </button>
          ))}
        </div>
        {showResult && (
          <>
            <div className={`study-feedback ${isCorrect ? 'correct' : 'wrong'}`}>
              <span className="feedback-icon">{isCorrect ? '\u2714' : '\u2716'}</span>
              <div className="feedback-body">
                <p className="study-explanation">{current.explanation}</p>
                {isCorrect && <span className="coin-earned">+10 &#x1FA99;</span>}
              </div>
            </div>
            <button className="btn btn-primary" onClick={handleNext}>
              {willEnd ? 'Finish Bonus Round' : 'Next Question'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
