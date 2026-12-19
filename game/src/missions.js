// Four dawn sorties over the estuary, each teaching one more decision:
// rings, a parcel drop, a precision landing, then all of it in a crosswind on thin fuel.

export const MISSIONS = [
  {
    id: 1,
    name: 'First Light Rings',
    brief: 'Take off north, thread the five dawn rings over the bay, then come home and land.',
    wind: { x: 0, z: 0 },
    fuel: 100,
    parTime: 150,
    objectives: [
      { type: 'takeoff', label: 'Take off — full throttle (W), rotate at 65 kt (↓ / S pulls up)' },
      { type: 'rings', label: 'Thread the dawn rings', rings: [
        { x: 0, y: 150, z: -760, r: 34 },
        { x: 330, y: 185, z: -1180, r: 32 },
        { x: 760, y: 150, z: -980, r: 32 },
        { x: 700, y: 120, z: -420, r: 30 },
        { x: 260, y: 130, z: -140, r: 30 },
      ] },
      { type: 'land', label: 'Land back on the home strip' },
    ],
  },
  {
    id: 2,
    name: 'Parcel for the Lighthouse',
    brief: 'Carry the mail parcel east. Line up over the lighthouse point and drop it in the marked zone — mind your speed, the parcel keeps your momentum.',
    wind: { x: 2.5, z: 0 },
    fuel: 92,
    parTime: 170,
    objectives: [
      { type: 'takeoff', label: 'Take off with the parcel aboard' },
      { type: 'rings', label: 'Follow the guide rings east', rings: [
        { x: 240, y: 170, z: -560, r: 34 },
        { x: 560, y: 175, z: -640, r: 34 },
      ] },
      { type: 'drop', label: 'Drop the parcel in the zone (Space)', zone: { x: 820, z: -520, r: 95 } },
      { type: 'land', label: 'Return and land on the home strip' },
    ],
  },
  {
    id: 3,
    name: 'Village Low Pass',
    brief: 'Wake the village: two low passes down the main lane below 260 ft, then a precision landing. Slow is smooth, stalled is swimming.',
    wind: { x: -2, z: 1.5 },
    fuel: 85,
    parTime: 180,
    objectives: [
      { type: 'takeoff', label: 'Take off and turn east to the village' },
      { type: 'lowpass', label: 'Low pass down the village lane (below 260 ft)', gate: { x: 260, z: -60, r: 150, maxAltFt: 260 }, count: 2 },
      { type: 'land', label: 'Precision landing — centreline and gentle sink score most', precision: true },
    ],
  },
  {
    id: 4,
    name: 'Crosswind, Thin Fuel',
    brief: 'A stiff crosswind, half a tank, and the volcano rings. Every throttle second is a decision now. Bring her home.',
    wind: { x: 9, z: -3 },
    fuel: 46,
    parTime: 210,
    objectives: [
      { type: 'takeoff', label: 'Take off into the crosswind — crab into it' },
      { type: 'rings', label: 'Thread the volcano rings', rings: [
        { x: -420, y: 240, z: -900, r: 32 },
        { x: -950, y: 330, z: -1400, r: 32 },
        { x: -620, y: 300, z: -700, r: 30 },
        { x: -180, y: 190, z: -420, r: 30 },
      ] },
      { type: 'land', label: 'Land on fumes — one good approach', precision: true },
    ],
  },
];

// Tracks progress through one mission's objectives and keeps score.
export class MissionRun {
  constructor(mission) {
    this.mission = mission;
    this.objectiveIndex = 0;
    this.ringIndex = 0;
    this.passes = 0;
    this.score = 0;
    this.elapsed = 0;
    this.done = false;
    this.failed = null;
    this.parcel = null;      // { x, y, z, vx, vz, vy, landed }
    this.dropScore = null;
    this.landingScore = null;
    this.messages = [];
  }

  get objective() { return this.mission.objectives[this.objectiveIndex] || null; }

  get objectiveLabel() {
    const o = this.objective;
    if (!o) return 'Sortie complete';
    if (o.type === 'rings') return `${o.label}  ${this.ringIndex}/${o.rings.length}`;
    if (o.type === 'lowpass') return `${o.label}  ${this.passes}/${o.count}`;
    return o.label;
  }

  // Where the guidance arrow should point right now.
  targetPoint() {
    const o = this.objective;
    if (!o) return null;
    if (o.type === 'rings') return o.rings[this.ringIndex] || null;
    if (o.type === 'drop') return { x: o.zone.x, y: 60, z: o.zone.z };
    if (o.type === 'lowpass') return { x: o.gate.x, y: 70, z: o.gate.z };
    if (o.type === 'land') return { x: 0, y: 60, z: -460 };
    if (o.type === 'takeoff') return { x: 0, y: 120, z: -700 };
    return null;
  }

  say(text, kind = 'info') { this.messages.push({ text, kind, at: this.elapsed }); }

  advance(points, text) {
    this.score += points;
    if (text) this.say(text, 'good');
    this.objectiveIndex++;
    this.ringIndex = 0;
    this.passes = 0;
    if (this.objectiveIndex >= this.mission.objectives.length) this.done = true;
  }

  // Called every frame with the plane; returns event names for sound/particles.
  update(dt, plane, groundAt) {
    const events = [];
    if (this.done || this.failed) return events;
    this.elapsed += dt;
    const o = this.objective;
    if (!o) return events;

    if (o.type === 'takeoff' && !plane.onGround && plane.altitude > 26) {
      this.advance(150, 'Airborne. The estuary is yours.');
      events.push('takeoff');
    }

    if (o.type === 'rings') {
      const ring = o.rings[this.ringIndex];
      if (ring) {
        const d = Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
        if (d < ring.r) {
          this.ringIndex++;
          const centreBonus = Math.round(120 * (1 - d / ring.r));
          this.score += 300 + centreBonus;
          this.say(centreBonus > 70 ? `Dead centre! +${300 + centreBonus}` : `Ring threaded +${300 + centreBonus}`, 'good');
          events.push('ring');
          if (this.ringIndex >= o.rings.length) this.advance(0, null);
        }
      }
    }

    if (o.type === 'lowpass') {
      const d = Math.hypot(plane.x - o.gate.x, plane.z - o.gate.z);
      const lowEnough = plane.altitudeFeet < o.gate.maxAltFt + 60;
      if (d < o.gate.r && lowEnough && !plane.onGround) {
        if (!this._inGate) {
          this._inGate = true;
          this.passes++;
          this.score += 400;
          this.say(`The village is awake! Pass ${this.passes}/${o.count} +400`, 'good');
          events.push('ring');
          if (this.passes >= o.count) this.advance(0, null);
        }
      } else if (d > o.gate.r + 260) {
        this._inGate = false;
      }
    }

    // Parcel physics, once dropped.
    if (this.parcel && !this.parcel.landed) {
      const p = this.parcel;
      p.vy -= 9.81 * dt;
      p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt;
      p.vx *= (1 - dt * 0.55); p.vz *= (1 - dt * 0.55); // parachute drag
      if (p.vy < -7) p.vy = -7;
      const ground = groundAt(p.x, p.z);
      if (p.y <= ground + 1) {
        p.y = ground + 1;
        p.landed = true;
        events.push('parcel-down');
        if (o.type === 'drop') {
          const miss = Math.hypot(p.x - o.zone.x, p.z - o.zone.z);
          if (miss <= o.zone.r) {
            this.dropScore = Math.round(600 * (1 - miss / o.zone.r)) + 200;
            this.advance(this.dropScore, `Parcel delivered, ${Math.round(miss)} m from the mark! +${this.dropScore}`);
          } else {
            this.dropScore = 0;
            this.say(`Parcel landed ${Math.round(miss)} m off — the keeper will row for it.`, 'warn');
            this.advance(0, null);
          }
        }
      }
    }
    return events;
  }

  dropParcel(plane) {
    if (this.parcel) return false;
    this.parcel = {
      x: plane.x, y: plane.y - 3, z: plane.z,
      vx: Math.sin(plane.heading) * plane.speed * 0.82,
      vz: -Math.cos(plane.heading) * plane.speed * 0.82,
      vy: plane.verticalSpeed * 0.4,
      landed: false,
    };
    this.say('Parcel away!', 'info');
    return true;
  }

  // Touchdown judgement when the land objective is active. Returns true if the sortie ends.
  onTouchdown(plane, quality, sinkRate) {
    const o = this.objective;
    if (!o || o.type !== 'land') return false;
    if (plane.speed > 30) return false; // still rolling out; judged when slow
    this.landingScore = quality;
    const points = Math.round(quality * 8);
    this.advance(points, `Touchdown. Landing score ${quality}/100 (+${points})`);
    return true;
  }

  stars(plane) {
    if (!this.done) return 0;
    let stars = 1;
    if (plane.hull > 72 && this.elapsed < this.mission.parTime * 1.5) stars = 2;
    if (plane.hull > 90 && this.elapsed < this.mission.parTime && plane.fuel > 8) stars = 3;
    return stars;
  }
}
