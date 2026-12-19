// Painted once in the stadium's 800 × 500 coordinates, behind live play.
function oval(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  ctx.fill();
}

function cloud(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const shade = ctx.createLinearGradient(0, -63, 0, 12);
  shade.addColorStop(0, '#ffffff');
  shade.addColorStop(0.6, '#e2f2ff');
  shade.addColorStop(1, '#99bddd');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(-107, 4);
  ctx.bezierCurveTo(-149, 0, -133, -35, -99, -29);
  ctx.bezierCurveTo(-95, -55, -63, -61, -42, -49);
  ctx.bezierCurveTo(-19, -91, 47, -79, 53, -40);
  ctx.bezierCurveTo(76, -54, 101, -39, 103, -24);
  ctx.bezierCurveTo(141, -32, 151, 6, 112, 7);
  ctx.bezierCurveTo(60, 15, -60, 10, -107, 4);
  ctx.fill();
  ctx.restore();
}

function wallLights(ctx) {
  const edge = [[0,244], [112,250], [154,263], [335,265], [498,265], [658,262], [701,248], [800,244]];
  const colors = ['#ff354d', '#ffdf41', '#49ff94', '#68caff'];
  let bulb = 0;
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#193543';
  for (let i = 1; i < edge.length; i++) {
    const [x, y] = edge[i - 1];
    const [endX, endY] = edge[i];
    const count = Math.round((endX - x) / 12);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    for (let j = 0; j < count; j++) {
      const px = x + (endX - x) * (j + 0.5) / count;
      const py = y + (endY - y) * (j + 0.5) / count + 3;
      const color = colors[bulb++ % colors.length];
      ctx.shadowColor = color;
      ctx.shadowBlur = 7;
      oval(ctx, px, py, 2.4, 3.2, color);
      ctx.shadowBlur = 0;
      oval(ctx, px, py, 1, 1.5, '#fffbd9');
    }
  }
}

export function winterBackdrop() {
  const layer = document.createElement('canvas');
  layer.width = 800;
  layer.height = 500;
  const ctx = layer.getContext('2d');
  const haze = ctx.createLinearGradient(0, 0, 0, 300);
  haze.addColorStop(0, '#5a8eb5aa');
  haze.addColorStop(1, '#bdddf020');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, 800, 300);
  ctx.clearRect(188, 165, 98, 84);
  cloud(ctx, 84, 84, 1.16);
  cloud(ctx, 362, 69, 0.95);
  cloud(ctx, 680, 92, 1.31);
  wallLights(ctx);

  // Snow follows the grass, leaving the mound, paths and batter's box clear.
  ctx.save();
  ctx.clip(new Path2D('M54 300 Q400 281 750 299 L605 346 Q400 324 202 346 Z M0 332 L21 370 L0 373Z M800 332 L780 370 L800 373Z'));
  const snow = ctx.createLinearGradient(0, 290, 0, 346);
  snow.addColorStop(0, '#b4dcf4ea');
  snow.addColorStop(0.47, '#f4fbffe6');
  snow.addColorStop(1, '#d4edffd9');
  ctx.fillStyle = snow;
  ctx.fillRect(0, 285, 800, 100);
  for (let i = 0; i < 560; i++) {
    oval(ctx, (i * 137) % 800, 290 + (i * i * 13 % 79), 1 + i % 6, 0.8, '#ffffff77');
  }
  ctx.restore();
  ctx.globalCompositeOperation = 'destination-out';
  oval(ctx, 406, 297, 57, 6, '#000');
  ctx.globalCompositeOperation = 'source-over';
  for (const side of [0, 1]) {
    ctx.save();
    if (side) { ctx.translate(800, 0); ctx.scale(-1, 1); }
    ctx.translate(0, 70);
    ctx.scale(0.74, 0.86);
    ctx.fillStyle = '#c8e4f8';
    ctx.fill(new Path2D('M0 364 Q35 361 72 386 Q103 382 147 435 Q172 435 198 500 H0 Z'));
    ctx.fillStyle = '#f3faff';
    ctx.fill(new Path2D('M0 370 Q35 367 71 392 Q113 396 141 444 Q168 444 185 500 H0 Z'));
    ctx.restore();
  }
  return layer;
}

// Fixed seeds keep weather independent of pitch and reward randomness.
const flakes = Array.from({ length: 200 }, (_, i) => {
  const x = (i * 137.51) % 800;
  const start = x < 239 ? 87 : x < 505 ? 72 : 98;
  const origin = x < 239 ? Math.min(x, 205) : x < 505 ? Math.max(258, Math.min(x, 462)) : Math.max(552, x);
  return { x, origin, start, distance: 290 + (i * 47 % 94) - start,
    phase: (i * 0.75487766) % 1, speed: 0.12 + (i % 13) * 0.009, radius: 0.8 + (i % 7) * 0.21 };
});

export function drawSnow(ctx, seconds) {
  ctx.save();
  ctx.fillStyle = '#ffffffed';
  ctx.beginPath();
  for (const f of flakes) {
    const t = (f.phase + seconds * f.speed) % 1;
    const x = f.origin + (f.x - f.origin) * t + 12 * Math.sin(t * 5 + f.x) + t * 8;
    const y = f.start + t * f.distance;
    if (y > 228 && Math.abs(x - 400) < 85) continue;
    if (x > 184 && x < 291 && y > 160 && y < 253) continue;
    ctx.moveTo(x + f.radius, y);
    ctx.arc(x, y, f.radius, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.restore();
}
