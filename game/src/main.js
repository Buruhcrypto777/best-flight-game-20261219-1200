// Muara Skies — Dawn Patrol. A little monoplane, an estuary at first light,
// and four sorties that each ask a different question of the pilot.
//
// Controls: W/X throttle · A/D or ←/→ bank · ↓ pull up, ↑ push down (stick style)
//           Space drop parcel / brake · C camera · P pause · R restart · M mute · H help
// Mouse drag steers; touch drag steers with cruise throttle held for you.

import { ChaseCamera } from './camera.js';
import { FlightModel, clamp } from './flight-model.js';
import { drawTerrain, drawRunway, drawScenery, groundAt, onRunway, RUNWAY } from './terrain.js';
import { drawSky, drawRing, drawDropZone } from './sky-render.js';
import { drawAircraft, drawAircraftShadow, drawCockpit } from './aircraft-render.js';
import { drawHud } from './hud-instruments.js';
import { MISSIONS, MissionRun } from './missions.js';
import { InputControls } from './input-controls.js';
import { ParticleSystem } from './particles.js';
import { AudioSynth } from './audio-synth.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new InputControls(canvas);
const audio = new AudioSynth();
const camera = new ChaseCamera();
const plane = new FlightModel();
const particles = new ParticleSystem();

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

let state = 'title';            // title | flying | paused | complete | failed
let missionIndex = 0;
let run = new MissionRun(MISSIONS[0]);
let view = 'chase';             // chase | cockpit
let time = 0;
let helpUntil = 0;
let failReason = '';
let failTimer = 0;
let pendingLanding = null;
let stallBeepAt = 0;
let exhaustAt = 0;
let titlePlaneAngle = 0;

const bestScores = loadBest();

function loadBest() {
  try { return JSON.parse(localStorage.getItem('muara-skies-best') || '{}'); }
  catch { return {}; }
}
function saveBest() {
  try { localStorage.setItem('muara-skies-best', JSON.stringify(bestScores)); } catch { /* private mode */ }
}

function resize() {
  const w = Math.min(1920, window.innerWidth || 1280);
  const h = Math.min(1200, window.innerHeight || 720);
  canvas.width = w; canvas.height = h;
  camera.resize(w, h);
}
window.addEventListener('resize', resize);
resize();

function startMission(index) {
  missionIndex = clamp(index, 0, MISSIONS.length - 1);
  const mission = MISSIONS[missionIndex];
  run = new MissionRun(mission);
  plane.reset(0, 170, 0, false);
  plane.fuel = mission.fuel;
  view = 'chase';
  pendingLanding = null;
  failTimer = 0;
  state = 'flying';
  helpUntil = time + (missionIndex === 0 ? 16 : 7);
  camera.snapTo(plane);
  run.say(mission.brief, 'info');
}

function fail(reason) {
  if (state !== 'flying') return;
  failReason = reason;
  failTimer = 1.4;
  state = 'failing';
}

function completeSortie() {
  state = 'complete';
  const stars = run.stars(plane);
  const prev = bestScores[run.mission.id];
  if (!prev || run.score > prev.score) {
    bestScores[run.mission.id] = { score: run.score, stars: Math.max(stars, prev?.stars || 0) };
    saveBest();
  }
  audio.chime(true);
}

// Deterministic scenes for the entry screenshots: real renders of this same code,
// posed mid-sortie so the contact sheet shows the game as it is actually flown.
function setupShot(mode) {
  time = 12.35;
  if (mode === 'cover') {
    missionIndex = 0;
    run = new MissionRun(MISSIONS[0]);
    run.objectiveIndex = 1; run.ringIndex = 1; run.score = 1240; run.elapsed = 58;
    run.say('Ring threaded +412', 'good');
    plane.reset(205, -1015, 0.65, true);
    plane.y = 172; plane.speed = 57; plane.throttle = 0.72; plane.bank = 0.24; plane.pitch = 0.05;
    plane.fuel = 81;
    state = 'flying'; view = 'chase';
  } else if (mode === 'cockpit') {
    missionIndex = 1;
    run = new MissionRun(MISSIONS[1]);
    run.objectiveIndex = 2; run.score = 980; run.elapsed = 74;
    plane.reset(330, -455, 1.27, true);
    plane.y = 152; plane.speed = 50; plane.throttle = 0.58; plane.bank = -0.10; plane.pitch = -0.03;
    plane.fuel = 74;
    state = 'flying'; view = 'cockpit';
  } else if (mode === 'landing') {
    missionIndex = 0;
    run = new MissionRun(MISSIONS[0]);
    run.objectiveIndex = 2; run.score = 2310; run.elapsed = 132;
    run.say('Final approach — centreline, gentle sink', 'info');
    plane.reset(10, 470, 0.015, true);
    plane.y = 62; plane.speed = 37; plane.throttle = 0.24; plane.bank = 0.05; plane.pitch = -0.045;
    plane.verticalSpeed = -2.4; plane.fuel = 63;
    state = 'flying'; view = 'chase';
  } else if (mode === 'complete') {
    missionIndex = 1;
    run = new MissionRun(MISSIONS[1]);
    run.objectiveIndex = MISSIONS[1].objectives.length;
    run.done = true; run.score = 2980; run.elapsed = 141;
    run.dropScore = 742; run.landingScore = 91;
    plane.reset(4, -60, 0, false);
    plane.speed = 6; plane.fuel = 41; plane.hull = 96;
    state = 'complete'; view = 'chase';
  } else { // title
    missionIndex = 0;
    run = new MissionRun(MISSIONS[0]);
    poseTitlePlane();
    state = 'title'; view = 'chase';
  }
  camera.snapTo(plane);
  // A breath of exhaust and ring sparkle so the stills feel alive.
  for (let i = 0; i < 26; i++) {
    particles.exhaust(plane);
    const p = particles.particles[particles.particles.length - 1];
    if (p) { p.x -= Math.sin(plane.heading) * i * 2.6; p.z += Math.cos(plane.heading) * i * 2.6; p.y += i * 0.12; p.life = i * 0.035; }
  }
}

function poseTitlePlane() {
  plane.reset(-260, -420, 0.85, true);
  plane.y = 205; plane.speed = 55; plane.throttle = 0.66; plane.bank = 0.30; plane.pitch = 0.04;
  plane.fuel = 88;
}

function update(dt) {
  time += dt;
  if (state === 'title') {
    titlePlaneAngle += dt * 0.045;
    plane.heading = 0.85 + Math.sin(titlePlaneAngle) * 0.5;
    plane.bank = Math.cos(titlePlaneAngle) * 0.34;
    plane.x += Math.sin(plane.heading) * plane.speed * dt;
    plane.z += -Math.cos(plane.heading) * plane.speed * dt;
    plane.propAngle += dt * 34;
    if (Math.hypot(plane.x, plane.z + 200) > 1500) poseTitlePlane();
    camera.follow(plane, dt, time);
    particles.update(dt, time);
    emitExhaust(dt);
    return;
  }
  if (state === 'paused' || state === 'complete') return;
  if (state === 'failed') { particles.update(dt, time); return; }

  const controls = input.read();
  const wind = run.mission.wind;
  const sinkBefore = plane.verticalSpeed;
  const event = plane.step(dt, controls, wind);
  camera.follow(plane, dt, time);
  particles.update(dt, time);
  emitExhaust(dt);
  audio.update(dt, plane, state === 'flying' || state === 'failing');

  if (event === 'touchdown-soft' || event === 'touchdown-hard') {
    const hard = event === 'touchdown-hard';
    particles.touchdownDust(plane, hard);
    audio.thud(hard);
    camera.shake = hard ? 0.85 : 0.35;
    const quality = plane.landingScore(Math.max(0, -sinkBefore), plane.x - RUNWAY.x);
    if (run.objective?.type === 'land' && onRunway(plane.x, plane.z)) {
      pendingLanding = { quality, sink: Math.max(0, -sinkBefore) };
      run.say(hard ? 'Heavy arrival — roll her out…' : 'Wheels down. Roll out and brake (Space).', hard ? 'warn' : 'good');
    } else if (run.objective?.type === 'land') {
      run.say('That is not the strip — take off and come round again.', 'warn');
    } else {
      run.say(hard ? 'Heavy touchdown. She can still fly.' : 'Touchdown. Throttle up to fly again.', hard ? 'warn' : 'info');
    }
  } else if (event === 'crash' || event === 'splash') {
    particles.touchdownDust(plane, true);
    if (event === 'splash') particles.splash(plane);
    audio.thud(true);
    camera.shake = 1.3;
    fail(event === 'splash' ? 'You ditched in the estuary. The fishing boats will tow her in.'
                             : 'A bent aeroplane and a bruised pride. She will fly again after repairs.');
  }

  if (pendingLanding && plane.onGround && plane.speed < 13) {
    run.onTouchdown(plane, pendingLanding.quality, pendingLanding.sink);
    pendingLanding = null;
    if (run.done) completeSortie();
  }

  const events = run.update(dt, plane, groundAt);
  for (const e of events) {
    if (e === 'ring') {
      audio.chime(true);
      const target = run.targetPoint();
      particles.emit(plane.x, plane.y, plane.z, {
        count: 30, spread: 16, speed: 9, rise: 4, life: 1.3,
        size: 2.4, colour: '255,205,95', alpha: 0.9, gravity: -2.5,
      });
      void target;
    }
    if (e === 'takeoff') audio.chime(false);
    if (e === 'parcel-down') audio.thud(false);
  }

  if (plane.stalled && time > stallBeepAt) {
    audio.stallWarning();
    stallBeepAt = time + 0.85;
  }
  if (plane.crashed) fail('The hull gave out. Dawn patrol will send a boat.');
  if (plane.fuel <= 0 && plane.onGround && plane.speed < 3 && !pendingLanding && run.objective?.type !== 'land') {
    fail('Out of fuel and out of options, parked in the long grass.');
  }
  if (state === 'failing') {
    failTimer -= dt;
    if (failTimer <= 0) state = 'failed';
  }
}

function emitExhaust(dt) {
  exhaustAt -= dt;
  if (exhaustAt <= 0 && plane.throttle > 0.04 && !plane.crashed) {
    particles.exhaust(plane);
    exhaustAt = 0.045;
  }
}

function handleKeys() {
  if (input.wasPressed('m')) {
    audio.ensureStarted();
    const muted = audio.toggleMute();
    if (state === 'flying') run.say(muted ? 'Sound off' : 'Sound on', 'info');
  }
  if (state === 'title') {
    for (let i = 1; i <= MISSIONS.length; i++) {
      if (input.wasPressed(String(i))) { audio.ensureStarted(); startMission(i - 1); }
    }
    if (input.wasPressed('enter', ' ')) { audio.ensureStarted(); startMission(missionIndex); }
  } else if (state === 'flying' || state === 'failing') {
    if (input.wasPressed('p', 'escape')) state = 'paused';
    if (input.wasPressed('c')) view = view === 'chase' ? 'cockpit' : 'chase';
    if (input.wasPressed('r')) startMission(missionIndex);
    if (input.wasPressed('h')) helpUntil = time + 9;
    if (input.wasPressed(' ') && !plane.onGround && run.objective?.type === 'drop' && !run.parcel) {
      if (run.dropParcel(plane)) audio.chime(false);
    }
  } else if (state === 'paused') {
    if (input.wasPressed('p', 'escape', 'enter')) state = 'flying';
    if (input.wasPressed('r')) startMission(missionIndex);
    if (input.wasPressed('q')) { state = 'title'; poseTitlePlane(); camera.snapTo(plane); }
  } else if (state === 'complete') {
    if (input.wasPressed('enter', ' ') && missionIndex < MISSIONS.length - 1) startMission(missionIndex + 1);
    if (input.wasPressed('r')) startMission(missionIndex);
    if (input.wasPressed('escape', 'q')) { state = 'title'; poseTitlePlane(); camera.snapTo(plane); }
  } else if (state === 'failed') {
    if (input.wasPressed('r', 'enter', ' ')) startMission(missionIndex);
    if (input.wasPressed('escape', 'q')) { state = 'title'; poseTitlePlane(); camera.snapTo(plane); }
  }
  if (input.wasPressed('mouse') || input.keys.size > 0) audio.ensureStarted();
  input.endFrame();
}

function drawParcel() {
  const parcel = run.parcel;
  if (!parcel) return;
  const p = camera.project(parcel.x, parcel.y, parcel.z);
  if (!p) return;
  const s = Math.max(3, 2.2 * p.scale);
  if (!parcel.landed) {
    // Canopy and lines.
    ctx.fillStyle = '#e8722a';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - s * 3.4, s * 2.6, s * 1.15, 0, Math.PI, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f3e9d2';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - s * 3.4, s * 1.25, s * 1.15, 0, Math.PI, 0);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,36,32,0.8)';
    ctx.lineWidth = Math.max(1, s * 0.14);
    ctx.beginPath();
    ctx.moveTo(p.x - s * 2.4, p.y - s * 3.2); ctx.lineTo(p.x, p.y);
    ctx.moveTo(p.x + s * 2.4, p.y - s * 3.2); ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  ctx.fillStyle = '#a8763e';
  ctx.fillRect(p.x - s, p.y - s * 0.8, s * 2, s * 1.6);
  ctx.strokeStyle = '#6e4a22'; ctx.lineWidth = Math.max(1, s * 0.16);
  ctx.strokeRect(p.x - s, p.y - s * 0.8, s * 2, s * 1.6);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - s * 0.8); ctx.lineTo(p.x, p.y + s * 0.8);
  ctx.stroke();
}

function drawObjectives() {
  const objective = run.objective;
  if (!objective || state === 'title') return;
  if (objective.type === 'rings') {
    objective.rings.forEach((ring, i) => {
      const ringState = i < run.ringIndex ? 'done' : i === run.ringIndex ? 'active' : 'next';
      drawRing(ctx, camera, ring, ringState, time);
    });
  } else if (objective.type === 'drop' && !run.parcel?.landed) {
    drawDropZone(ctx, camera, objective.zone, time);
  } else if (objective.type === 'lowpass') {
    drawRing(ctx, camera, { x: objective.gate.x, y: 68, z: objective.gate.z, r: 58 }, 'active', time);
  }
}

function render() {
  const { width, height } = canvas;
  const storm = run.mission.id === 4 && state !== 'title' ? 1 : 0;
  drawSky(ctx, camera, time, storm);
  drawTerrain(ctx, camera, time);
  drawRunway(ctx, camera, time);
  drawScenery(ctx, camera, time);
  drawObjectives();
  drawParcel();
  drawAircraftShadow(ctx, camera, plane, groundAt(plane.x, plane.z));
  particles.draw(ctx, camera, time);
  if (view === 'cockpit' && state !== 'title') drawCockpit(ctx, width, height, plane, time);
  else drawAircraft(ctx, width, height, plane, time);

  if (state === 'title') drawTitle(width, height);
  else {
    drawHud(ctx, width, height, plane, run, time, view);
    if (state === 'flying' && time < helpUntil) drawHelp(width, height);
    if (state === 'paused') drawPaused(width, height);
    if (state === 'complete') drawComplete(width, height);
    if (state === 'failed') drawFailed(width, height);
  }
}

function overlayPanel(width, height, w, h) {
  const x = width / 2 - w / 2, y = height / 2 - h / 2;
  ctx.fillStyle = 'rgba(14,18,30,0.78)';
  ctx.strokeStyle = 'rgba(255,205,140,0.55)';
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 20); ctx.fill(); ctx.stroke();
  return { x, y };
}

function centred(value, x, y, size, colour, weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function drawTitle(width, height) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, 'rgba(18,20,44,0.42)');
  grad.addColorStop(0.55, 'rgba(18,20,44,0.10)');
  grad.addColorStop(1, 'rgba(18,20,44,0.52)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  centred('MUARA SKIES', width / 2, height * 0.155, Math.min(84, width * 0.068), '#fff3dc', 900);
  centred('—  D A W N   P A T R O L  —', width / 2, height * 0.235, 24, '#ffd166', 800);
  centred('Four sorties over the estuary in the little cream-and-teal monoplane.', width / 2, height * 0.285, 19, 'rgba(255,243,220,0.92)', 600);

  const cardW = Math.min(880, width * 0.88), cardH = 252;
  const { x, y } = overlayPanel(width, height + height * 0.40, cardW, cardH);
  MISSIONS.forEach((mission, i) => {
    const rowY = y + 40 + i * 52;
    const best = bestScores[mission.id];
    ctx.fillStyle = i === missionIndex ? 'rgba(255,209,102,0.16)' : 'rgba(255,255,255,0.04)';
    ctx.beginPath(); ctx.roundRect(x + 22, rowY - 22, cardW - 44, 44, 10); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(`${i + 1}`, x + 42, rowY);
    ctx.fillStyle = '#fff6e6';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText(mission.name, x + 78, rowY);
    ctx.fillStyle = 'rgba(255,240,220,0.72)';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(mission.objectives.map((o) => o.type).join('  →  '), x + 400, rowY);
    if (best) {
      ctx.fillStyle = '#ffd166';
      ctx.font = '700 17px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${'★'.repeat(best.stars)}${'☆'.repeat(3 - best.stars)}  ${best.score}`, x + cardW - 42, rowY);
      ctx.textAlign = 'left';
    }
  });
  centred('Press 1–4 to fly a sortie  ·  W/X throttle  ·  A/D bank  ·  ↓ pull up  ·  Space drop/brake  ·  C cockpit', width / 2, y + cardH + 34, 17, '#ffe9c8', 700);
}

function drawHelp(width, height) {
  const w = 560, h = 168;
  const x = width / 2 - w / 2, y = height - h - 128;
  ctx.fillStyle = 'rgba(14,18,30,0.72)';
  ctx.strokeStyle = 'rgba(255,205,140,0.45)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill(); ctx.stroke();
  centred('FLYING HER', width / 2, y + 28, 16, '#ffd166', 800);
  const lines = [
    'W / X — throttle up / down        A / D or ← / → — bank & turn',
    '↓ pull up · ↑ push down (stick)    Space — drop parcel / brake',
    'C cockpit · P pause · R restart · M mute · drag mouse to steer',
    'Slow + steep = stall. Watch fuel and hull; both end sorties. Follow the gold arrow.',
  ];
  lines.forEach((line, i) => centred(line, width / 2, y + 60 + i * 27, 16.5, '#fff3dc', 600));
}

function drawPaused(width, height) {
  ctx.fillStyle = 'rgba(10,12,24,0.45)';
  ctx.fillRect(0, 0, width, height);
  const { y } = overlayPanel(width, height, 520, 300);
  centred('PAUSED', width / 2, y + 56, 40, '#fff3dc', 900);
  centred(run.mission.brief, width / 2, y + 108, 16, 'rgba(255,243,220,0.9)', 600);
  const lines = [
    'W / X throttle · A / D bank · ↓ pull up · ↑ push down',
    'Space drop / brake · C cockpit · H help · M mute',
    'P resume · R restart sortie · Q back to title',
  ];
  lines.forEach((line, i) => centred(line, width / 2, y + 158 + i * 34, 17, '#ffe9c8', 600));
}

function drawComplete(width, height) {
  ctx.fillStyle = 'rgba(10,14,26,0.38)';
  ctx.fillRect(0, 0, width, height);
  const { y } = overlayPanel(width, height, 600, 392);
  centred('SORTIE COMPLETE', width / 2, y + 52, 38, '#fff3dc', 900);
  centred(run.mission.name, width / 2, y + 92, 20, '#ffd166', 800);
  const stars = run.stars(plane);
  centred(`${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`, width / 2, y + 140, 52, '#ffd166', 900);
  const mins = Math.floor(run.elapsed / 60), secs = Math.floor(run.elapsed % 60);
  const rows = [
    ['Score', run.score.toLocaleString('en-US')],
    ['Time', `${mins}:${String(secs).padStart(2, '0')}  (par ${Math.floor(run.mission.parTime / 60)}:${String(run.mission.parTime % 60).padStart(2, '0')})`],
    ['Fuel remaining', `${Math.round(plane.fuel)}%`],
    ['Hull', `${Math.round(plane.hull)}%`],
  ];
  if (run.dropScore !== null) rows.push(['Parcel', run.dropScore > 0 ? `delivered +${run.dropScore}` : 'missed the zone']);
  if (run.landingScore !== null) rows.push(['Landing', `${run.landingScore}/100`]);
  rows.forEach(([label, value], i) => {
    const rowY = y + 188 + i * 30;
    ctx.fillStyle = 'rgba(255,240,220,0.78)';
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(label, width / 2 - 190, rowY);
    ctx.fillStyle = '#fff6e6';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(value, width / 2 + 190, rowY);
  });
  const hint = missionIndex < MISSIONS.length - 1
    ? 'Enter — next sortie · R — fly it again · Esc — title'
    : 'R — fly it again · Esc — title. The estuary is yours, pilot.';
  centred(hint, width / 2, y + 362, 16, '#ffe9c8', 700);
}

function drawFailed(width, height) {
  ctx.fillStyle = 'rgba(16,10,14,0.45)';
  ctx.fillRect(0, 0, width, height);
  const { y } = overlayPanel(width, height, 600, 300);
  centred('SORTIE OVER', width / 2, y + 58, 38, '#ffb08a', 900);
  // Wrap the reason over two lines.
  const words = failReason.split(' ');
  let line = '', lineY = y + 118;
  ctx.font = '600 18px system-ui, sans-serif';
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > 500 && line) {
      centred(line, width / 2, lineY, 18, '#fff3dc', 600);
      line = word; lineY += 28;
    } else line = line ? `${line} ${word}` : word;
  }
  centred(line, width / 2, lineY, 18, '#fff3dc', 600);
  centred(`Score ${run.score.toLocaleString('en-US')} · R — try again · Esc — title`, width / 2, y + 238, 17, '#ffe9c8', 700);
}

if (shotMode) setupShot(shotMode);
else { poseTitlePlane(); camera.snapTo(plane); }

let lastStamp = performance.now();
function frame(stamp) {
  const dt = shotMode ? 0 : Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  if (!shotMode) {
    handleKeys();
    update(dt);
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
