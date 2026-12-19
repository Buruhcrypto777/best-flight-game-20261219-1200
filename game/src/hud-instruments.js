// The lit instrument overlay: compass tape, airspeed and altimeter dials, artificial
// horizon, throttle/fuel/hull bars, minimap, target guidance and mission readouts.

import { heightAt, RUNWAY, LIGHTHOUSE, VILLAGE } from './terrain.js';

const AMBER = '#ffcf87';
const CYAN = '#8fe8ff';
const PANEL = 'rgba(16,20,30,0.62)';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = 'rgba(255,205,140,0.38)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill(); ctx.stroke();
}

function text(ctx, value, x, y, size, colour = '#fff3dc', align = 'left', weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

export function drawHud(ctx, width, height, plane, run, time, view) {
  drawCompassTape(ctx, width, plane);
  drawMissionPanel(ctx, run, plane);
  drawScorePanel(ctx, width, run);
  if (view !== 'cockpit') {
    drawDial(ctx, 86, height * 0.46, 62, {
      label: 'AIRSPEED', unit: 'kt', value: plane.speedKnots, max: 200,
      dangerFrom: null, warnBelow: 52,
    });
    drawDial(ctx, width - 86, height * 0.46, 62, {
      label: 'ALTITUDE', unit: 'ft', value: plane.altitudeFeet, max: 3000,
      sub: `${plane.verticalSpeed >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(plane.verticalSpeed * 197))} fpm`,
    });
    drawArtificialHorizon(ctx, width / 2, height - 60, 42, plane);
  }
  drawBars(ctx, 24, height - 118, plane);
  drawMinimap(ctx, width - 104, height - 104, 80, plane, run);
  drawTargetGuide(ctx, width, height, plane, run, time);
  drawWarnings(ctx, width, height, plane, time);
  drawToasts(ctx, width, height, run);
  // Flight-path marker at screen centre.
  const cx = width / 2, cy = height * 0.47;
  ctx.strokeStyle = 'rgba(143,232,255,0.9)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(cx, cy, 11, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy); ctx.lineTo(cx - 13, cy);
  ctx.moveTo(cx + 13, cy); ctx.lineTo(cx + 26, cy);
  ctx.moveTo(cx, cy - 13); ctx.lineTo(cx, cy - 22);
  ctx.stroke();
}

function drawCompassTape(ctx, width, plane) {
  const w = Math.min(460, width * 0.44), x = width / 2 - w / 2, y = 14;
  panel(ctx, x, y, w, 44, 10);
  const heading = plane.headingDeg;
  const pxPerDeg = w / 120;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, w - 8, 36, 8); ctx.clip();
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -70; d <= 70; d += 5) {
    const bearing = Math.round(((heading + d) % 360 + 360) % 360 / 5) * 5 % 360;
    const offset = ((bearing - heading + 540) % 360) - 180;
    const px = width / 2 + offset * pxPerDeg;
    if (px < x + 6 || px > x + w - 6) continue;
    const major = bearing % 45 === 0;
    ctx.strokeStyle = major ? AMBER : 'rgba(255,230,200,0.55)';
    ctx.lineWidth = major ? 2.4 : 1.3;
    ctx.beginPath(); ctx.moveTo(px, y + 30); ctx.lineTo(px, y + (major ? 18 : 24)); ctx.stroke();
    if (major) text(ctx, names[bearing], px, y + 11, 15, bearing === 0 ? '#ff9d7a' : AMBER, 'center', 800);
    else if (bearing % 30 === 0) text(ctx, String(bearing / 10).padStart(2, '0'), px, y + 11, 11, 'rgba(255,240,220,0.8)', 'center');
  }
  ctx.restore();
  // Lubber line and digital heading.
  ctx.fillStyle = '#ff9d7a';
  ctx.beginPath();
  ctx.moveTo(width / 2 - 7, y + 44); ctx.lineTo(width / 2 + 7, y + 44); ctx.lineTo(width / 2, y + 34);
  ctx.closePath(); ctx.fill();
  panel(ctx, width / 2 - 34, y + 46, 68, 24, 7);
  text(ctx, `${String(Math.round(heading)).padStart(3, '0')}°`, width / 2, y + 59, 15, CYAN, 'center', 800);
}

function drawMissionPanel(ctx, run, plane) {
  const w = 348;
  panel(ctx, 18, 14, w, 76, 12);
  text(ctx, `SORTIE ${run.mission.id} · ${run.mission.name.toUpperCase()}`, 34, 34, 15, AMBER);
  wrapText(ctx, run.objectiveLabel, 34, 58, w - 30, 16, '#fff6e6');
  if (run.mission.wind.x !== 0 || run.mission.wind.z !== 0) {
    const windKt = Math.round(Math.hypot(run.mission.wind.x, run.mission.wind.z) * 1.944);
    text(ctx, `WIND ${windKt} kt`, 34, 82, 12, CYAN);
  }
}

function drawScorePanel(ctx, width, run) {
  const w = 196, x = width - w - 18;
  panel(ctx, x, 14, w, 76, 12);
  text(ctx, 'SCORE', x + 16, 34, 12, 'rgba(255,230,200,0.75)');
  text(ctx, run.score.toLocaleString('en-US'), x + w - 16, 36, 24, '#ffe9b8', 'right', 800);
  const mins = Math.floor(run.elapsed / 60), secs = Math.floor(run.elapsed % 60);
  text(ctx, `TIME ${mins}:${String(secs).padStart(2, '0')}  ·  PAR ${Math.floor(run.mission.parTime / 60)}:${String(run.mission.parTime % 60).padStart(2, '0')}`,
    x + 16, 66, 13, CYAN);
}

function wrapText(ctx, value, x, y, maxWidth, size, colour) {
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  const words = value.split(' ');
  let line = '', lineY = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, x, lineY, size, colour, 'left', 600);
      line = word; lineY += size + 3;
    } else line = trial;
  }
  text(ctx, line, x, lineY, size, colour, 'left', 600);
}

function drawDial(ctx, x, y, r, dial) {
  ctx.fillStyle = 'rgba(12,16,24,0.78)';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,140,0.65)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,205,140,0.22)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(x, y, r - 7, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i <= 20; i++) {
    const frac = i / 20;
    const a = Math.PI * 0.75 + frac * Math.PI * 1.5;
    const major = i % 5 === 0;
    const warn = dial.warnBelow && frac * dial.max < dial.warnBelow;
    ctx.strokeStyle = warn ? '#ff7a5c' : major ? AMBER : 'rgba(255,230,200,0.6)';
    ctx.lineWidth = major ? 2.6 : 1.3;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - (major ? 17 : 12)), y + Math.sin(a) * (r - (major ? 17 : 12)));
    ctx.lineTo(x + Math.cos(a) * (r - 7), y + Math.sin(a) * (r - 7));
    ctx.stroke();
    if (major) {
      const label = dial.max >= 1000 ? String(Math.round(frac * dial.max / 100) / 10) : String(Math.round(frac * dial.max));
      text(ctx, label, x + Math.cos(a) * (r - 28), y + Math.sin(a) * (r - 28), 12, '#ffe9c8', 'center');
    }
  }
  const frac = Math.max(0, Math.min(1, dial.value / dial.max));
  const needle = Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(needle) * 12, y - Math.sin(needle) * 12);
  ctx.lineTo(x + Math.cos(needle) * (r - 14), y + Math.sin(needle) * (r - 14));
  ctx.stroke();
  ctx.fillStyle = '#f3e9d2';
  ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
  text(ctx, dial.label, x, y + r * 0.66, 11, 'rgba(255,230,200,0.85)', 'center', 800);
  ctx.fillStyle = 'rgba(8,12,20,0.92)';
  ctx.beginPath(); ctx.roundRect(x - 34, y + r * 0.36 - 12, 68, 24, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(143,232,255,0.4)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x - 34, y + r * 0.36 - 12, 68, 24, 7); ctx.stroke();
  text(ctx, `${Math.round(dial.value)} ${dial.unit}`, x, y + r * 0.36 + 1, 15, CYAN, 'center', 800);
  if (dial.sub) text(ctx, dial.sub, x, y + r + 16, 13, CYAN, 'center');
}

function drawArtificialHorizon(ctx, x, y, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-plane.bank);
  const pitchPx = plane.pitch * r * 1.5;
  ctx.fillStyle = '#4a7fb8';
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#8a5f3d';
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#ffe9b8'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, pitchPx); ctx.lineTo(r * 1.6, pitchPx); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.4;
  for (const step of [-2, -1, 1, 2]) {
    const yy = pitchPx + step * r * 0.26;
    const half = step % 2 === 0 ? r * 0.42 : r * 0.26;
    ctx.beginPath(); ctx.moveTo(-half, yy); ctx.lineTo(half, yy); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,205,140,0.7)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.22, y); ctx.lineTo(x - r * 0.22, y + 7);
  ctx.moveTo(x + r * 0.62, y); ctx.lineTo(x + r * 0.22, y); ctx.lineTo(x + r * 0.22, y + 7);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
}

function drawBars(ctx, x, y, plane) {
  const w = 212;
  panel(ctx, x, y, w, 102, 12);
  bar(ctx, x + 16, y + 24, w - 32, 'THROTTLE', plane.throttle * 100, '#ffb84d');
  bar(ctx, x + 16, y + 56, w - 32, 'FUEL', plane.fuel, plane.fuel < 18 ? '#ff7a5c' : '#8fe8a8');
  bar(ctx, x + 16, y + 88, w - 32, 'HULL', plane.hull, plane.hull < 35 ? '#ff7a5c' : '#8fd0ff');
}

function bar(ctx, x, y, w, label, percent, colour) {
  text(ctx, label, x, y - 8, 11, 'rgba(255,230,200,0.85)', 'left', 800);
  text(ctx, `${Math.round(percent)}%`, x + w, y - 8, 11, colour, 'right', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 9, 4.5); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(0, w * Math.min(100, percent) / 100), 9, 4.5); ctx.fill();
}

// Cached land dots for the minimap, sampled once from the same height field.
let minimapLand = null;
function landDots() {
  if (minimapLand) return minimapLand;
  minimapLand = [];
  for (let gx = -2600; gx <= 2600; gx += 130) {
    for (let gz = -2600; gz <= 2600; gz += 130) {
      const h = heightAt(gx, gz);
      if (h > 2) minimapLand.push({ x: gx, z: gz, high: h > 140 });
    }
  }
  return minimapLand;
}

function drawMinimap(ctx, cx, cy, r, plane, run) {
  ctx.fillStyle = 'rgba(18,44,64,0.78)';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  const scale = r / 2400;
  for (const dot of landDots()) {
    ctx.fillStyle = dot.high ? '#a8876d' : '#5d9a68';
    ctx.fillRect(cx + dot.x * scale - 2.4, cy + dot.z * scale - 2.4, 4.8, 4.8);
  }
  // Runway, village, lighthouse.
  ctx.strokeStyle = '#f4f0e2'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx + RUNWAY.x * scale, cy + RUNWAY.zNorth * scale);
  ctx.lineTo(cx + RUNWAY.x * scale, cy + RUNWAY.zSouth * scale);
  ctx.stroke();
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath(); ctx.arc(cx + VILLAGE.x * scale, cy + VILLAGE.z * scale, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff8a6a';
  ctx.beginPath(); ctx.arc(cx + LIGHTHOUSE.x * scale, cy + LIGHTHOUSE.z * scale, 3.6, 0, Math.PI * 2); ctx.fill();
  const target = run.targetPoint();
  if (target) {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(cx + target.x * scale, cy + target.z * scale, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(cx + target.x * scale, cy + target.z * scale, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,205,140,0.65)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  text(ctx, 'N', cx, cy - r + 13, 14, AMBER, 'center', 800);
  // Own ship arrow.
  ctx.save();
  ctx.translate(cx + plane.x * scale, cy + plane.z * scale);
  ctx.rotate(plane.heading);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#26313d'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3.6); ctx.lineTo(-6, 7);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawTargetGuide(ctx, width, height, plane, run, time) {
  const target = run.targetPoint();
  if (!target || plane.onGround) return;
  const dx = target.x - plane.x, dz = target.z - plane.z;
  const dist = Math.hypot(dx, dz);
  const bearing = Math.atan2(dx, -dz);
  let rel = bearing - plane.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const cx = width / 2, cy = height * 0.47;
  const orbit = 74 + Math.sin(time * 3) * 4;
  const ax = cx + Math.sin(rel) * orbit;
  const ay = cy - Math.cos(rel) * orbit * 0.62;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(rel);
  ctx.fillStyle = '#ffd166';
  ctx.strokeStyle = 'rgba(90,55,10,0.8)'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -13); ctx.lineTo(9, 8); ctx.lineTo(0, 3); ctx.lineTo(-9, 8);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  text(ctx, dist >= 1000 ? `${(dist / 1000).toFixed(1)} km` : `${Math.round(dist)} m`,
    cx, cy + 108, 15, '#ffe9b8', 'center', 800);
}

function drawWarnings(ctx, width, height, plane, time) {
  const warnings = [];
  if (plane.stalled) warnings.push('STALL — NOSE DOWN, POWER ON');
  if (plane.fuel <= 0) warnings.push('FUEL EMPTY — GLIDE HOME');
  else if (plane.fuel < 14) warnings.push('LOW FUEL');
  if (plane.hull < 35 && plane.hull > 0) warnings.push('HULL CRITICAL');
  if (!plane.onGround && plane.altitude < 22 && plane.verticalSpeed < -6) warnings.push('SINK RATE');
  warnings.forEach((warning, i) => {
    if (Math.floor(time * 2.4) % 2 === 0 || i > 0) {
      const w = ctx.measureText(warning).width;
      panel(ctx, width / 2 - 190, height * 0.26 + i * 40, 380, 34, 9);
      text(ctx, warning, width / 2, height * 0.26 + i * 40 + 18, 17, '#ff9d7a', 'center', 800);
    }
  });
}

function drawToasts(ctx, width, height, run) {
  const recent = run.messages.filter((m) => run.elapsed - m.at < 3.6).slice(-2);
  recent.forEach((message, i) => {
    const age = run.elapsed - message.at;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (3.6 - age) / 0.7);
    panel(ctx, width / 2 - 240, 104 + i * 42, 480, 36, 10);
    text(ctx, message.text, width / 2, 104 + i * 42 + 19, 17,
      message.kind === 'good' ? '#a8f0b8' : message.kind === 'warn' ? '#ffb08a' : '#fff3dc', 'center', 700);
    ctx.restore();
  });
}
