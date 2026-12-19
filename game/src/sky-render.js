// Dawn sky: layered gradient, the sun clearing the eastern sea, fading stars,
// drifting cloud banks and the distant volcano silhouette in the haze.

const CLOUDS = [];
for (let i = 0; i < 46; i++) {
  const angle = (i / 46) * Math.PI * 2 + Math.sin(i * 7.3) * 0.24;
  const dist = 2400 + ((i * 613) % 1400);
  CLOUDS.push({
    x: Math.sin(angle) * dist, z: -Math.cos(angle) * dist,
    y: 460 + ((i * 389) % 280), w: 210 + ((i * 271) % 260), seed: i * 1.37,
  });
}

const STARS = [];
for (let i = 0; i < 130; i++) {
  STARS.push({ x: ((i * 977) % 1280) / 1280, y: ((i * 613) % 360) / 720, r: 0.6 + ((i * 37) % 10) / 9 });
}

export function drawSky(ctx, cam, time, storm = 0) {
  const { width, height } = cam;
  const horizon = Math.max(height * 0.18, Math.min(height * 0.86, cam.horizonY()));
  const sky = ctx.createLinearGradient(0, 0, 0, Math.max(1, horizon));
  if (storm > 0.5) {
    sky.addColorStop(0, '#2c3550');
    sky.addColorStop(0.55, '#5d5a72');
    sky.addColorStop(0.85, '#c08a72');
    sky.addColorStop(1, '#e8a87e');
  } else {
    sky.addColorStop(0, '#26355e');
    sky.addColorStop(0.38, '#5d5f8e');
    sky.addColorStop(0.68, '#c97e7d');
    sky.addColorStop(0.9, '#f2a56b');
    sky.addColorStop(1, '#ffc98a');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizon + 2);
  // Below the horizon the sea haze takes over; terrain paints over most of it.
  const sea = ctx.createLinearGradient(0, horizon, 0, height);
  sea.addColorStop(0, '#eaa67c');
  sea.addColorStop(0.25, '#7d8a96');
  sea.addColorStop(1, '#3d6a80');
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizon, width, height - horizon);

  // Last stars, only high in the west-dark part of the sky.
  ctx.fillStyle = 'rgba(240,244,255,0.55)';
  for (const star of STARS) {
    const y = star.y * height;
    if (y > horizon * 0.55) continue;
    ctx.globalAlpha = 0.5 * (1 - y / (horizon * 0.55));
    ctx.beginPath(); ctx.arc(star.x * width, y, star.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The sun: fixed in the east, so it swings across the view as you turn.
  const sun = cam.project(cam.x + 5200, 260, cam.z - 900);
  if (sun && sun.x > -260 && sun.x < width + 260) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 340);
    glow.addColorStop(0, 'rgba(255,236,190,0.95)');
    glow.addColorStop(0.18, 'rgba(255,196,120,0.55)');
    glow.addColorStop(1, 'rgba(255,170,100,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sun.x - 340, sun.y - 340, 680, 680);
    ctx.fillStyle = '#fff3d4';
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe3ae';
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 27, 0, Math.PI * 2); ctx.fill();
  }

  drawClouds(ctx, cam, time, storm);
}

function drawClouds(ctx, cam, time, storm) {
  const drawn = [];
  for (const cloud of CLOUDS) {
    const driftX = cloud.x + Math.sin(time * 0.008 + cloud.seed) * 60 + time * 2.2 % 400;
    const p = cam.project(driftX, cloud.y, cloud.z);
    if (!p || p.depth < 300) continue;
    drawn.push({ p, cloud });
  }
  drawn.sort((a, b) => b.p.depth - a.p.depth);
  for (const { p, cloud } of drawn) {
    const w = cloud.w * p.scale;
    if (w < 14) continue;
    const h = w * 0.135;
    const warm = storm > 0.5 ? '196,178,184' : '255,214,178';
    const shade = storm > 0.5 ? '120,116,140' : '214,150,150';
    // Three overlapping puffs with a lit top and a mauve belly.
    for (let i = 0; i < 3; i++) {
      const ox = (i - 1) * w * 0.30;
      const oy = Math.sin(cloud.seed + i * 2.1) * h * 0.35;
      const rw = w * (0.34 - Math.abs(i - 1) * 0.07);
      const grad = ctx.createLinearGradient(0, p.y + oy - h, 0, p.y + oy + h);
      grad.addColorStop(0, `rgba(${warm},0.58)`);
      grad.addColorStop(1, `rgba(${shade},0.52)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(p.x + ox, p.y + oy, rw, h * (1 - Math.abs(i - 1) * 0.22), 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// The target ring: a glowing torus of light with a chevron, impossible to mistake.
export function drawRing(ctx, cam, ring, state, time) {
  const centre = cam.project(ring.x, ring.y, ring.z);
  if (!centre) return;
  const r = ring.r * centre.scale;
  if (r < 3) return;
  const colours = {
    active: ['#ffd166', 'rgba(255,190,80,0.30)'],
    next: ['rgba(255,225,170,0.55)', 'rgba(255,210,140,0.10)'],
    done: ['rgba(140,230,170,0.5)', 'rgba(140,230,170,0.08)'],
  };
  const [stroke, glow] = colours[state] || colours.next;
  const pulse = state === 'active' ? 1 + Math.sin(time * 4) * 0.035 : 1;
  ctx.strokeStyle = glow;
  ctx.lineWidth = Math.max(3, r * 0.16);
  ctx.beginPath(); ctx.arc(centre.x, centre.y, r * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = Math.max(2, r * 0.055);
  ctx.beginPath(); ctx.arc(centre.x, centre.y, r * pulse, 0, Math.PI * 2); ctx.stroke();
  // Four studs on the ring so its plane reads in 3D.
  ctx.fillStyle = stroke;
  for (let i = 0; i < 4; i++) {
    const a = time * (state === 'active' ? 0.9 : 0.25) + i * Math.PI / 2;
    const sx = centre.x + Math.cos(a) * r * pulse;
    const sy = centre.y + Math.sin(a) * r * pulse;
    ctx.beginPath(); ctx.arc(sx, sy, Math.max(2, r * 0.05), 0, Math.PI * 2); ctx.fill();
  }
  if (state === 'active') {
    const bob = Math.sin(time * 3.2) * Math.max(3, r * 0.08);
    ctx.fillStyle = '#ffd166';
    const cy = centre.y - r * pulse - Math.max(14, r * 0.34) + bob;
    const s = Math.max(8, r * 0.20);
    ctx.beginPath();
    ctx.moveTo(centre.x - s, cy);
    ctx.lineTo(centre.x + s, cy);
    ctx.lineTo(centre.x, cy + s * 1.25);
    ctx.closePath(); ctx.fill();
  }
}

// The parcel drop zone: a pulsing target painted on the ground.
export function drawDropZone(ctx, cam, zone, time) {
  const pulse = 1 + Math.sin(time * 3) * 0.05;
  for (const [radius, fill] of [[zone.r, 'rgba(255,209,102,0.20)'], [zone.r * 0.62, 'rgba(255,209,102,0.30)'], [zone.r * 0.3, 'rgba(255,120,80,0.45)']]) {
    const points = [];
    for (let i = 0; i <= 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const x = zone.x + Math.cos(a) * radius * pulse;
      const z = zone.z + Math.sin(a) * radius * pulse;
      points.push(cam.project(x, 2.5, z));
    }
    if (points.some((p) => !p)) continue;
    ctx.fillStyle = fill;
    ctx.beginPath();
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath(); ctx.fill();
  }
  const centre = cam.project(zone.x, 26, zone.z);
  if (centre) {
    ctx.fillStyle = '#ffd166';
    ctx.font = `700 ${Math.max(13, Math.min(30, 900 / centre.depth * 14))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('DROP ZONE', centre.x, centre.y);
  }
}
