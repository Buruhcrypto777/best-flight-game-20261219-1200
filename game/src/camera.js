// Chase camera and perspective projection. World axes: x east, z south, y up (metres).
// Heading 0 faces north (-z) and grows clockwise, like a compass.

export function headingVector(heading) {
  return { x: Math.sin(heading), z: -Math.cos(heading) };
}

export class ChaseCamera {
  constructor() {
    this.x = 0; this.y = 120; this.z = 0;
    this.heading = 0; this.pitch = 0;
    this.shake = 0;
    this.width = 1280; this.height = 720;
    this.focal = 900;
  }

  resize(width, height) {
    this.width = width; this.height = height;
    this.focal = height * 1.28;
  }

  // Sit behind and above the aircraft, easing toward its heading so turns feel flown, not snapped.
  follow(plane, dt, time) {
    const back = 34, lift = 11;
    const fwd = headingVector(plane.heading);
    const tx = plane.x - fwd.x * back;
    const tz = plane.z - fwd.z * back;
    const ty = plane.y + lift - plane.pitch * 16;
    const k = dt > 0 ? 1 - Math.exp(-dt * 7) : 1;
    this.x += (tx - this.x) * k;
    this.y += (ty - this.y) * k;
    this.z += (tz - this.z) * k;
    let dh = plane.heading - this.heading;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    this.heading += dh * (dt > 0 ? 1 - Math.exp(-dt * 5.5) : 1);
    this.pitch += ((plane.pitch * 0.55 - 0.06) - this.pitch) * k;
    this.shake = Math.max(0, this.shake - dt * 2.2);
    this.shakeX = this.shake > 0 ? Math.sin(time * 61) * this.shake * 7 : 0;
    this.shakeY = this.shake > 0 ? Math.cos(time * 53) * this.shake * 6 : 0;
  }

  snapTo(plane) {
    const fwd = headingVector(plane.heading);
    this.x = plane.x - fwd.x * 34;
    this.z = plane.z - fwd.z * 34;
    this.y = plane.y + 11 - plane.pitch * 16;
    this.heading = plane.heading;
    this.pitch = plane.pitch * 0.55 - 0.06;
    this.shake = 0; this.shakeX = 0; this.shakeY = 0;
  }

  // Project a world point. Returns null behind the camera, else screen x/y, depth and scale (px per metre).
  project(x, y, z) {
    const dx = x - this.x, dz = z - this.z, dy = y - this.y;
    const fwd = headingVector(this.heading);
    const right = { x: -fwd.z, z: fwd.x };
    let depth = dx * fwd.x + dz * fwd.z;
    const side = dx * right.x + dz * right.z;
    if (depth < 2) return null;
    // Pitch the view: rotate depth/up around the right axis.
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const up = dy * cp - depth * sp;
    depth = dy * sp + depth * cp;
    if (depth < 2) return null;
    const scale = this.focal / depth;
    return {
      x: this.width / 2 + side * scale + (this.shakeX || 0),
      y: this.height / 2 - up * scale + (this.shakeY || 0),
      depth, scale,
    };
  }

  horizonY() {
    // Screen y of a far point at camera height: where sky meets sea.
    const p = this.project(
      this.x + Math.sin(this.heading) * 6000, this.y,
      this.z - Math.cos(this.heading) * 6000);
    return p ? p.y : this.height / 2;
  }
}
