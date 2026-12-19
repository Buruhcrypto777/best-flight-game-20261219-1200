// The Muara estuary at dawn: analytic island terrain, water, rice terraces, a village,
// a lighthouse point and the home runway. Everything is drawn as projected polygons —
// no textures, no assets — so the whole archipelago exists in these few functions.

export const RUNWAY = { x: 0, zNorth: -460, zSouth: 240, halfWidth: 16, elevation: 14 };
export const LIGHTHOUSE = { x: 760, z: -620 };
export const VILLAGE = { x: 260, z: -60 };

function gauss(x, z, cx, cz, radius, height) {
  const dx = x - cx, dz = z - cz;
  return height * Math.exp(-(dx * dx + dz * dz) / (radius * radius));
}

function ridgeNoise(x, z) {
  return Math.sin(x * 0.0041 + z * 0.0023) * 9
       + Math.sin(x * 0.011 - z * 0.007) * 4.5
       + Math.sin((x + z) * 0.021) * 1.8;
}

// Height in metres above the sea. Negative is seabed.
export function heightAt(x, z) {
  let h = -26;
  h += gauss(x, z, 0, -120, 980, 78);        // home island
  h += gauss(x, z, -420, 420, 620, 52);      // south-west isle
  h += gauss(x, z, 1250, 520, 700, 64);      // south-east isle
  h += gauss(x, z, 1500, -1250, 760, 88);    // north-east isle
  h += gauss(x, z, -1550, -1750, 900, 430);  // the old volcano
  h += gauss(x, z, -1900, -350, 700, 150);   // western hills
  h += gauss(x, z, 420, -2100, 820, 120);    // far north shore
  h += gauss(x, z, -700, 1500, 760, 70);
  h += gauss(x, z, 1900, 1500, 820, 80);
  h += ridgeNoise(x, z) * Math.min(1, Math.max(0, (h + 10) / 60));
  // The river: a winding channel carved east of the home island down to the estuary mouth.
  const riverX = 880 + Math.sin(z * 0.0016) * 330;
  const riverDist = Math.abs(x - riverX);
  if (z > -2300 && z < 900) h -= 46 * Math.exp(-(riverDist * riverDist) / (150 * 150));
  // Flatten the airfield plateau so the runway sits on honest ground.
  const dxr = Math.max(0, Math.abs(x - RUNWAY.x) - 90);
  const dzr = Math.max(0, Math.max(RUNWAY.zNorth - 130 - z, z - (RUNWAY.zSouth + 130)));
  const flatDist = Math.hypot(dxr, dzr);
  const flat = Math.exp(-(flatDist * flatDist) / (260 * 260));
  h = h * (1 - flat) + RUNWAY.elevation * flat;
  // Village terrace.
  const dv = Math.hypot(x - VILLAGE.x, z - VILLAGE.z);
  const vf = Math.exp(-(dv * dv) / (230 * 230));
  h = h * (1 - vf * 0.8) + 22 * vf * 0.8;
  return h;
}

export function groundAt(x, z) {
  return Math.max(0, heightAt(x, z));
}

export function onRunway(x, z) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.halfWidth + 3
      && z >= RUNWAY.zNorth - 6 && z <= RUNWAY.zSouth + 6;
}

// Deterministic hash so trees and houses stand in the same place every frame.
function hash2(a, b) {
  let n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

const FOG = [238, 166, 124];

function fogged(rgb, depth) {
  const t = Math.min(0.86, Math.max(0, (depth - 700) / 3400));
  const r = Math.round(rgb[0] + (FOG[0] - rgb[0]) * t);
  const g = Math.round(rgb[1] + (FOG[1] - rgb[1]) * t);
  const b = Math.round(rgb[2] + (FOG[2] - rgb[2]) * t);
  return `rgb(${r},${g},${b})`;
}

// Colour of one terrain cell: sea, sand, flooded rice checks, grass, forest, rock, ash peak.
function cellColour(cx, cz, h, slope, time) {
  if (h < 1.2) {
    const shimmer = Math.sin(cx * 0.9 + cz * 1.7 + time * 1.4) * 7;
    return [36 + shimmer, 94 + shimmer, 124 + shimmer];       // dawn sea
  }
  if (h < 4.5) return [226, 196, 144];                          // sand spit
  const fieldZone = (cx < -260 && cx > -1050 && cz > -700 && cz < 520)
                 || (cx > 300 && cx < 760 && cz > 260 && cz < 820);
  if (fieldZone && h < 30 && slope < 0.16) {
    const check = (Math.floor(cx / 110) + Math.floor(cz / 110)) % 2 === 0;
    return check ? [118, 172, 94] : [94, 150, 98];             // rice terraces, two greens
  }
  if (h > 300) return [196, 178, 168];                          // ash cap
  if (h > 150 || slope > 0.85) return [122, 102, 92];           // rock
  const forest = hash2(Math.floor(cx / 90), Math.floor(cz / 90));
  if (forest > 0.45 && h > 16) return [50, 104, 64];            // forest
  return [94, 150, 78];                                         // grass
}

export function drawTerrain(ctx, cam, time) {
  const cell = 58, span = 31;
  const originX = Math.round(cam.x / cell) * cell;
  const originZ = Math.round(cam.z / cell) * cell;
  const quads = [];
  for (let i = -span; i < span; i++) {
    for (let j = -span; j < span; j++) {
      const x0 = originX + i * cell, z0 = originZ + j * cell;
      const x1 = x0 + cell, z1 = z0 + cell;
      const h00 = heightAt(x0, z0), h10 = heightAt(x1, z0);
      const h01 = heightAt(x0, z1), h11 = heightAt(x1, z1);
      const y00 = Math.max(0, h00), y10 = Math.max(0, h10);
      const y01 = Math.max(0, h01), y11 = Math.max(0, h11);
      const p00 = cam.project(x0, y00, z0), p10 = cam.project(x1, y10, z0);
      const p01 = cam.project(x0, y01, z1), p11 = cam.project(x1, y11, z1);
      if (!p00 || !p10 || !p01 || !p11) continue;
      const depth = (p00.depth + p10.depth + p01.depth + p11.depth) / 4;
      if (depth > 4200) continue;
      // Cheap off-screen cull.
      const minX = Math.min(p00.x, p10.x, p01.x, p11.x);
      const maxX = Math.max(p00.x, p10.x, p01.x, p11.x);
      const maxY = Math.max(p00.y, p10.y, p01.y, p11.y);
      if (maxX < -80 || minX > cam.width + 80 || maxY < -40) continue;
      const hAvg = (h00 + h10 + h01 + h11) / 4;
      const slope = Math.max(Math.abs(h10 - h00), Math.abs(h01 - h00)) / cell;
      // Dawn light from the east: east-facing slopes catch the sun.
      const shade = Math.max(0.62, Math.min(1.22, 1 + (h00 - h10) / cell * 0.55 + (h01 - h00) / cell * 0.18));
      const base = cellColour(x0 + cell / 2, z0 + cell / 2, hAvg, slope, time);
      const rgb = base.map((v) => Math.min(255, v * shade));
      quads.push({ p00, p10, p11, p01, depth, fill: fogged(rgb, depth) });
    }
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const q of quads) {
    ctx.fillStyle = q.fill;
    ctx.beginPath();
    ctx.moveTo(q.p00.x, q.p00.y);
    ctx.lineTo(q.p10.x, q.p10.y);
    ctx.lineTo(q.p11.x, q.p11.y);
    ctx.lineTo(q.p01.x, q.p01.y);
    ctx.closePath();
    ctx.fill();
  }
}

function groundPoly(ctx, cam, points, fill) {
  const projected = points.map(([x, z, y]) => cam.project(x, y ?? groundAt(x, z) + 0.4, z));
  if (projected.some((p) => !p)) return false;
  ctx.fillStyle = fill;
  ctx.beginPath();
  projected.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fill();
  return true;
}

export function drawRunway(ctx, cam, time) {
  const { x, zNorth, zSouth, halfWidth, elevation } = RUNWAY;
  const y = elevation + 0.5;
  // Apron and strip.
  groundPoly(ctx, cam, [[x - halfWidth - 26, zSouth + 40, y - 0.2], [x + halfWidth + 26, zSouth + 40, y - 0.2],
                        [x + halfWidth + 26, zNorth - 30, y - 0.2], [x - halfWidth - 26, zNorth - 30, y - 0.2]], '#7d8a6a');
  groundPoly(ctx, cam, [[x - halfWidth, zSouth, y], [x + halfWidth, zSouth, y],
                        [x + halfWidth, zNorth, y], [x - halfWidth, zNorth, y]], '#3c4148');
  // Edge lines.
  for (const side of [-1, 1]) {
    groundPoly(ctx, cam, [[x + side * (halfWidth - 1.6), zSouth, y + 0.1], [x + side * halfWidth, zSouth, y + 0.1],
                          [x + side * halfWidth, zNorth, y + 0.1], [x + side * (halfWidth - 1.6), zNorth, y + 0.1]], '#e8e4d8');
  }
  // Centreline dashes and threshold piano keys at both ends.
  for (let z = zSouth - 30; z > zNorth + 40; z -= 56) {
    groundPoly(ctx, cam, [[x - 1.1, z, y + 0.1], [x + 1.1, z, y + 0.1],
                          [x + 1.1, z - 30, y + 0.1], [x - 1.1, z - 30, y + 0.1]], '#f4f0e2');
  }
  for (const zEnd of [zSouth - 8, zNorth + 8]) {
    const dir = zEnd === zSouth - 8 ? -1 : 1;
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      groundPoly(ctx, cam, [[x + i * 4 - 1.2, zEnd, y + 0.1], [x + i * 4 + 1.2, zEnd, y + 0.1],
                            [x + i * 4 + 1.2, zEnd + dir * 34, y + 0.1], [x + i * 4 - 1.2, zEnd + dir * 34, y + 0.1]], '#f4f0e2');
    }
  }
  // Edge lights, lit amber in the dawn gloom, pulsing gently.
  const glow = 0.75 + Math.sin(time * 2.4) * 0.25;
  for (let z = zSouth; z >= zNorth; z -= 70) {
    for (const side of [-1, 1]) {
      const p = cam.project(x + side * (halfWidth + 3), y + 1.2, z);
      if (!p || p.depth > 2600) continue;
      const r = Math.max(1.6, 0.55 * p.scale);
      ctx.fillStyle = `rgba(255,190,80,${0.35 * glow})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Hangar and windsock beside the south apron.
  drawBox(ctx, cam, x + 64, elevation, zSouth - 30, 34, 13, 46, '#8a5a44', '#5d3b2c');
  drawBox(ctx, cam, x + 112, elevation, zSouth - 18, 22, 9, 30, '#a06a4c', '#6b4630');
  const sockBase = cam.project(x - 44, elevation, zSouth - 60);
  const sockTop = cam.project(x - 44, elevation + 11, zSouth - 60);
  if (sockBase && sockTop) {
    ctx.strokeStyle = '#e8e4d8'; ctx.lineWidth = Math.max(1, 0.3 * sockBase.scale);
    ctx.beginPath(); ctx.moveTo(sockBase.x, sockBase.y); ctx.lineTo(sockTop.x, sockTop.y); ctx.stroke();
    const flap = Math.sin(time * 6) * 0.12;
    const tip = cam.project(x - 44 + Math.cos(flap) * 7, elevation + 10.2, zSouth - 60 + Math.sin(flap) * 7);
    if (tip) {
      ctx.strokeStyle = '#ff7a3c'; ctx.lineWidth = Math.max(2, 0.9 * sockBase.scale);
      ctx.beginPath(); ctx.moveTo(sockTop.x, sockTop.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
    }
  }
}

// A simple shaded box (houses, hangars) with a pitched roof.
export function drawBox(ctx, cam, cx, baseY, cz, w, h, d, wall, roof) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
  const corners = [
    [x0, baseY, z0], [x1, baseY, z0], [x1, baseY, z1], [x0, baseY, z1],
    [x0, baseY + h, z0], [x1, baseY + h, z0], [x1, baseY + h, z1], [x0, baseY + h, z1],
  ].map(([x, y, z]) => cam.project(x, y, z));
  if (corners.some((p) => !p)) return;
  const faces = [
    { idx: [0, 1, 5, 4], fill: wall }, { idx: [1, 2, 6, 5], fill: shade(wall, 0.78) },
    { idx: [2, 3, 7, 6], fill: shade(wall, 0.62) }, { idx: [3, 0, 4, 7], fill: shade(wall, 0.88) },
  ];
  faces.sort((a, b) => avgDepth(corners, b.idx) - avgDepth(corners, a.idx));
  for (const f of faces) {
    ctx.fillStyle = f.fill;
    ctx.beginPath();
    f.idx.forEach((i, k) => (k === 0 ? ctx.moveTo(corners[i].x, corners[i].y) : ctx.lineTo(corners[i].x, corners[i].y)));
    ctx.closePath(); ctx.fill();
  }
  // Roof prism.
  const ridgeY = baseY + h + Math.min(w, d) * 0.32;
  const r0 = cam.project(cx, ridgeY, z0), r1 = cam.project(cx, ridgeY, z1);
  if (r0 && r1) {
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(corners[4].x, corners[4].y); ctx.lineTo(r0.x, r0.y);
    ctx.lineTo(r1.x, r1.y); ctx.lineTo(corners[7].x, corners[7].y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(roof, 0.72);
    ctx.beginPath();
    ctx.moveTo(corners[5].x, corners[5].y); ctx.lineTo(r0.x, r0.y);
    ctx.lineTo(r1.x, r1.y); ctx.lineTo(corners[6].x, corners[6].y);
    ctx.closePath(); ctx.fill();
  }
}

function avgDepth(points, idx) {
  return idx.reduce((s, i) => s + points[i].depth, 0) / idx.length;
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * f), g = Math.min(255, ((n >> 8) & 255) * f), b = Math.min(255, (n & 255) * f);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

// Trees, village houses, the lighthouse and fishing boats — the landmarks you navigate by.
export function drawScenery(ctx, cam, time) {
  const items = [];
  const cell = 95, span = 17;
  const ox = Math.round(cam.x / cell) * cell, oz = Math.round(cam.z / cell) * cell;
  for (let i = -span; i < span; i++) {
    for (let j = -span; j < span; j++) {
      const gx = ox + i * cell, gz = oz + j * cell;
      const r = hash2(gx / cell, gz / cell);
      if (r < 0.42) continue;
      const x = gx + (hash2(gx, gz) - 0.5) * 60;
      const z = gz + (hash2(gz, gx) - 0.5) * 60;
      const h = heightAt(x, z);
      if (h < 6 || h > 170) continue;
      if (Math.abs(x) < 150 && z > RUNWAY.zNorth - 160 && z < RUNWAY.zSouth + 160) continue;
      if (Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < 170) continue;
      const p = cam.project(x, h, z);
      if (!p || p.depth > 2400) continue;
      items.push({ kind: 'tree', x, z, h, depth: p.depth, seed: r });
    }
  }
  // Village: two lanes of houses with lit windows.
  for (let i = 0; i < 26; i++) {
    const lane = i % 2, along = Math.floor(i / 2);
    const x = VILLAGE.x + (lane === 0 ? -46 : 46) + (hash2(i, 7) - 0.5) * 18;
    const z = VILLAGE.z - 190 + along * 34 + (hash2(i, 13) - 0.5) * 12;
    const p = cam.project(x, groundAt(x, z), z);
    if (!p || p.depth > 2600) continue;
    items.push({ kind: 'house', x, z, depth: p.depth, seed: hash2(i, 3) });
  }
  const lp = cam.project(LIGHTHOUSE.x, groundAt(LIGHTHOUSE.x, LIGHTHOUSE.z), LIGHTHOUSE.z);
  if (lp && lp.depth < 4200) items.push({ kind: 'lighthouse', x: LIGHTHOUSE.x, z: LIGHTHOUSE.z, depth: lp.depth });
  // Fishing boats drifting on the estuary.
  for (let i = 0; i < 7; i++) {
    const z = -1500 + i * 330 + Math.sin(time * 0.05 + i) * 14;
    const x = 880 + Math.sin(z * 0.0016) * 330 + (hash2(i, 21) - 0.5) * 90;
    const p = cam.project(x, 0, z);
    if (!p || p.depth > 3000) continue;
    items.push({ kind: 'boat', x, z, depth: p.depth, seed: i });
  }
  items.sort((a, b) => b.depth - a.depth);
  for (const item of items) {
    if (item.kind === 'tree') drawTree(ctx, cam, item);
    else if (item.kind === 'house') drawHouse(ctx, cam, item, time);
    else if (item.kind === 'lighthouse') drawLighthouse(ctx, cam, time);
    else drawBoat(ctx, cam, item, time);
  }
}

function drawTree(ctx, cam, item) {
  const base = cam.project(item.x, item.h, item.z);
  const top = cam.project(item.x, item.h + 13 + item.seed * 7, item.z);
  if (!base || !top) return;
  const w = Math.max(1.5, 4.6 * base.scale);
  ctx.fillStyle = item.seed > 0.72 ? '#2e6b3e' : '#3a7d46';
  ctx.beginPath();
  ctx.moveTo(base.x - w, base.y);
  ctx.lineTo(top.x, top.y);
  ctx.lineTo(base.x + w, base.y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,190,120,0.35)';
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(top.x, top.y);
  ctx.lineTo(base.x + w, base.y);
  ctx.closePath(); ctx.fill();
}

const HOUSE_WALLS = ['#e8dcc4', '#dfc9a8', '#cfd8c8', '#e4cdb8'];
const HOUSE_ROOFS = ['#9c4a34', '#7c4a3a', '#8a5a44', '#6e5548'];

function drawHouse(ctx, cam, item, time) {
  const baseY = groundAt(item.x, item.z);
  const w = 17 + item.seed * 8, h = 8 + item.seed * 4, d = 20 + item.seed * 7;
  drawBox(ctx, cam, item.x, baseY, item.z, w, h, d,
    HOUSE_WALLS[Math.floor(item.seed * 4) % 4], HOUSE_ROOFS[Math.floor(item.seed * 7) % 4]);
  // One warm window per house — the village waking up.
  const win = cam.project(item.x - w * 0.22, baseY + h * 0.55, item.z - d / 2 - 0.3);
  if (win && win.depth < 1500) {
    const s = Math.max(1.4, 1.5 * win.scale);
    ctx.fillStyle = `rgba(255,205,110,${0.75 + Math.sin(time * 3 + item.seed * 9) * 0.15})`;
    ctx.fillRect(win.x - s / 2, win.y - s / 2, s, s * 1.2);
  }
}

function drawLighthouse(ctx, cam, time) {
  const { x, z } = LIGHTHOUSE;
  const baseY = groundAt(x, z);
  const height = 58;
  const base = cam.project(x, baseY, z);
  const top = cam.project(x, baseY + height, z);
  if (!base || !top) return;
  const wBase = Math.max(2, 7 * base.scale), wTop = Math.max(1.4, 4.2 * top.scale);
  // Striped tower, drawn as stacked bands.
  const bands = 5;
  for (let i = 0; i < bands; i++) {
    const t0 = i / bands, t1 = (i + 1) / bands;
    const y0 = base.y + (top.y - base.y) * t0, y1 = base.y + (top.y - base.y) * t1;
    const wa = wBase + (wTop - wBase) * t0, wb = wBase + (wTop - wBase) * t1;
    ctx.fillStyle = i % 2 === 0 ? '#f2ead8' : '#c8452e';
    ctx.beginPath();
    ctx.moveTo(base.x - wa, y0); ctx.lineTo(base.x + wa, y0);
    ctx.lineTo(top.x + wb, y1); ctx.lineTo(top.x - wb, y1);
    ctx.closePath(); ctx.fill();
  }
  // Lamp room and rotating beam.
  const lampY = top.y - Math.max(3, 4 * top.scale);
  ctx.fillStyle = '#2c2c34';
  ctx.fillRect(top.x - wTop * 1.15, lampY - Math.max(4, 5 * top.scale), wTop * 2.3, Math.max(4, 5 * top.scale));
  const beamAngle = time * 0.55;
  const beamLen = Math.max(60, 260 * top.scale);
  const grad = ctx.createRadialGradient(top.x, lampY, 2, top.x, lampY, beamLen);
  grad.addColorStop(0, 'rgba(255,230,160,0.55)');
  grad.addColorStop(1, 'rgba(255,230,160,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(top.x, lampY);
  ctx.arc(top.x, lampY, beamLen, beamAngle - 0.16, beamAngle + 0.16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(top.x, lampY, Math.max(2, 2.4 * top.scale), 0, Math.PI * 2); ctx.fill();
}

function drawBoat(ctx, cam, item, time) {
  const bob = Math.sin(time * 1.3 + item.seed * 2.1) * 0.5;
  const base = cam.project(item.x, bob, item.z);
  const mast = cam.project(item.x, 17 + bob, item.z);
  if (!base || !mast) return;
  const w = Math.max(2, 11 * base.scale);
  ctx.fillStyle = '#6e4630';
  ctx.beginPath();
  ctx.moveTo(base.x - w, base.y);
  ctx.lineTo(base.x + w, base.y);
  ctx.lineTo(base.x + w * 0.62, base.y + Math.max(2, 2.6 * base.scale));
  ctx.lineTo(base.x - w * 0.62, base.y + Math.max(2, 2.6 * base.scale));
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#4a3428'; ctx.lineWidth = Math.max(1, 0.35 * base.scale);
  ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(mast.x, mast.y); ctx.stroke();
  ctx.fillStyle = 'rgba(246,238,220,0.92)';
  ctx.beginPath();
  ctx.moveTo(mast.x, mast.y);
  ctx.lineTo(base.x + w * 0.78, base.y - Math.max(2, 2 * base.scale));
  ctx.lineTo(base.x, base.y - Math.max(2, 2 * base.scale));
  ctx.closePath(); ctx.fill();
}
