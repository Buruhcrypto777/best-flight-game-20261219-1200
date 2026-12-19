// The little dawn-patrol monoplane: throttle, lift, stall, banked turns, fuel and hull.
// Arcade-honest physics — every control answers at every speed, but slow and steep still stalls.

import { groundAt, onRunway, RUNWAY } from './terrain.js';

export const STALL_SPEED = 26;      // m/s
export const MAX_SPEED = 92;

export class FlightModel {
  constructor() { this.reset(); }

  reset(x = 0, z = 170, heading = 0, airborne = false) {
    this.x = x; this.z = z;
    this.y = airborne ? 190 : RUNWAY.elevation + 2.2;
    this.heading = heading;
    this.pitch = 0;                 // radians, nose up positive
    this.bank = 0;                  // radians, right wing down positive
    this.speed = airborne ? 54 : 0; // m/s
    this.throttle = airborne ? 0.62 : 0;
    this.verticalSpeed = 0;
    this.fuel = 100;                // percent
    this.hull = 100;                // percent
    this.onGround = !airborne;
    this.stalled = false;
    this.crashed = false;
    this.propAngle = 0;
    this.gearDown = true;
  }

  get altitude() { return Math.max(0, this.y - groundAt(this.x, this.z)); }
  get headingDeg() { return ((this.heading * 180 / Math.PI) % 360 + 360) % 360; }
  get speedKnots() { return this.speed * 1.944; }
  get altitudeFeet() { return this.y * 3.281; }

  // input: { throttleDelta, pitchInput (-1..1, + pulls nose up), bankInput (-1..1), brake }
  // wind: { x, z } m/s. Returns events: 'touchdown-soft' | 'touchdown-hard' | 'crash' | 'splash' | null.
  step(dt, input, wind = { x: 0, z: 0 }) {
    if (this.crashed) return null;
    this.propAngle += dt * (6 + this.throttle * 46);

    this.throttle = clamp(this.throttle + input.throttleDelta * dt * 0.55, 0, 1);
    if (this.fuel <= 0) this.throttle = Math.max(0, this.throttle - dt * 0.8);
    this.fuel = Math.max(0, this.fuel - dt * (0.22 + this.throttle * 0.85));

    // Bank eases toward the stick, and the turn rate follows the bank and speed.
    const targetBank = input.bankInput * 1.05;
    this.bank += (targetBank - this.bank) * Math.min(1, dt * 4.2);
    if (!this.onGround) {
      const turnRate = Math.tan(this.bank) * 9.81 / Math.max(24, this.speed);
      this.heading += clamp(turnRate, -0.85, 0.85) * dt;
    } else if (this.speed > 4) {
      this.heading += input.bankInput * dt * 0.35 * Math.min(1, this.speed / 18); // rudder steering
    }

    // Pitch: stick authority fades when slow, which is exactly when you need care.
    const authority = clamp(this.speed / 42, 0.25, 1);
    const targetPitch = input.pitchInput * 0.52 * authority;
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 3.4);
    if (this.onGround) this.pitch = Math.max(0, this.pitch * 0.6);

    // Energy: engine pushes, drag and climbing bleed, diving pays back.
    const thrust = this.throttle * 9.8;
    const drag = 0.0021 * this.speed * this.speed + (this.gearDown ? 0.35 : 0);
    const gravityAlongPath = -Math.sin(this.pitch) * 9.81;
    this.speed = clamp(this.speed + (thrust - drag + gravityAlongPath) * dt, 0, MAX_SPEED);
    if (this.onGround) {
      this.speed = Math.max(0, this.speed - dt * (input.brake ? 16 : 1.6));
      if (this.speed > 34 && input.pitchInput > 0.25) this.onGround = false; // rotate
    }

    this.stalled = !this.onGround && this.speed < STALL_SPEED;
    let climb = Math.sin(this.pitch) * this.speed;
    if (this.stalled) climb -= (STALL_SPEED - this.speed) * 0.85;   // the wing lets go
    climb -= Math.abs(Math.sin(this.bank)) * 2.4;                    // steep turns sink
    if (this.altitude < 14 && !this.onGround) climb += 1.1;          // ground effect cushion
    this.verticalSpeed += (climb - this.verticalSpeed) * Math.min(1, dt * 3);

    const fwdX = Math.sin(this.heading), fwdZ = -Math.cos(this.heading);
    this.x += (fwdX * this.speed + wind.x) * dt;
    this.z += (fwdZ * this.speed + wind.z) * dt;
    if (!this.onGround) this.y += this.verticalSpeed * dt;

    // Ground contact.
    const ground = groundAt(this.x, this.z);
    const floorY = ground + 2.2;
    if (this.y <= floorY) {
      const sink = -this.verticalSpeed;
      const overWater = ground <= 0.5;
      if (this.onGround) {
        this.y = floorY;
        return null;
      }
      this.y = floorY;
      this.onGround = true;
      const aligned = Math.abs(Math.sin(this.heading)) < 0.24; // roughly along the strip
      if (overWater) { this.crash(46); return 'splash'; }
      if (sink > 9.5 || Math.abs(this.bank) > 0.62 || this.speed > 74) { this.crash(58); return 'crash'; }
      if (!onRunway(this.x, this.z) && sink > 5.2) { this.hull -= 26; this.crashCheck(); return 'touchdown-hard'; }
      if (onRunway(this.x, this.z) && !aligned && this.speed > 40) { this.hull -= 18; return 'touchdown-hard'; }
      if (sink > 4.6) { this.hull -= 11; return 'touchdown-hard'; }
      return 'touchdown-soft';
    }
    if (this.onGround && this.y > floorY + 3) this.onGround = false;
    // Soft world edge: a gentle headwind turns you home.
    const range = Math.hypot(this.x, this.z);
    if (range > 3400) this.heading += Math.sin(Math.atan2(-this.x, this.z) - this.heading) * dt * 0.25;
    return null;
  }

  crash(damage) {
    this.hull -= damage;
    this.speed *= 0.25;
    this.throttle = 0;
    this.crashCheck();
  }

  crashCheck() {
    if (this.hull <= 0) { this.hull = 0; this.crashed = true; }
  }

  // Landing quality 0..100, judged at touchdown for the debrief.
  landingScore(sinkRate, centreOffset) {
    const sinkPart = clamp(100 - Math.max(0, sinkRate - 1.2) * 16, 0, 100);
    const centrePart = clamp(100 - Math.abs(centreOffset) * 5.5, 0, 100);
    return Math.round(sinkPart * 0.65 + centrePart * 0.35);
  }
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
