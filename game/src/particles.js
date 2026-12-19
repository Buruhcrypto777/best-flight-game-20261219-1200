// Exhaust smoke, ring sparkles, touchdown dust, sea spray and the dawn bird flocks.

export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.birds = [];
    for (let flock = 0; flock < 3; flock++) {
      const cx = -600 + flock * 700, cz = -900 - flock * 260, cy = 210 + flock * 45;
      for (let i = 0; i < 9; i++) {
        this.birds.push({
          flock, slot: i,
          x: cx + (i % 3 - 1) * 16, y: cy + Math.abs(i % 3 - 1) * -4, z: cz + Math.floor(i / 3) * 15,
          phase: i * 0.7,
        });
      }
    }
  }

  emit(x, y, z, options = {}) {
    const count = options.count || 8;
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 700) return;
      const spread = options.spread || 4;
      this.particles.push({
        x: x + (Math.random() - 0.5) * spread,
        y: y + (Math.random() - 0.5) * spread * 0.6,
        z: z + (Math.random() - 0.5) * spread,
        vx: (options.vx || 0) + (Math.random() - 0.5) * (options.speed || 6),
        vy: (options.vy || 0) + Math.random() * (options.rise || 3),
        vz: (options.vz || 0) + (Math.random() - 0.5) * (options.speed || 6),
        life: 0, maxLife: options.life || 1.4,
        size: options.size || 2.2,
        colour: options.colour || '255,240,220',
        alpha: options.alpha || 0.55,
        gravity: options.gravity ?? -1.2,
      });
    }
  }

  exhaust(plane) {
    const backX = plane.x - Math.sin(plane.heading) * 5;
    const backZ = plane.z + Math.cos(plane.heading) * 5;
    this.emit(backX, plane.y - 0.6, backZ, {
      count: 1, spread: 0.7, speed: 1.6, rise: 0.7, life: 1.15,
      size: 1.5 + plane.throttle * 1.6, colour: '235,228,218', alpha: 0.30,
    });
  }

  ringBurst(ring) {
    this.emit(ring.x, ring.y, ring.z, {
      count: 42, spread: ring.r * 1.1, speed: 13, rise: 5, life: 1.5,
      size: 2.6, colour: '255,205,95', alpha: 0.9, gravity: -3,
    });
  }

  touchdownDust(plane, hard) {
    this.emit(plane.x, plane.y - 1.6, plane.z, {
      count: hard ? 46 : 20, spread: 7, speed: hard ? 15 : 8, rise: hard ? 6 : 3,
      life: 1.7, size: 3.4, colour: '216,192,150', alpha: 0.6, gravity: -2.4,
    });
  }

  splash(plane) {
    this.emit(plane.x, 1, plane.z, {
      count: 60, spread: 9, speed: 11, rise: 13, life: 1.6,
      size: 3, colour: '205,235,245', alpha: 0.85, gravity: -9,
    });
  }

  update(dt, time) {
    for (const p of this.particles) {
      p.life += dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    }
    this.particles = this.particles.filter((p) => p.life < p.maxLife);
    for (const bird of this.birds) {
      bird.x += dt * 13;
      bird.z += dt * 4.5;
      bird.y += Math.sin(time * 2.2 + bird.phase) * dt * 2.4;
      if (bird.x > 2600) bird.x = -2600;
    }
  }

  draw(ctx, cam, time) {
    const sorted = this.particles
      .map((p) => ({ p, s: cam.project(p.x, p.y, p.z) }))
      .filter((e) => e.s && e.s.depth < 1600)
      .sort((a, b) => b.s.depth - a.s.depth);
    for (const { p, s } of sorted) {
      const fade = 1 - p.life / p.maxLife;
      const r = Math.max(1, p.size * s.scale * (0.6 + p.life * 0.9));
      ctx.fillStyle = `rgba(${p.colour},${(p.alpha * fade).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.fill();
    }
    // Birds: two flapping strokes each, silhouetted against the dawn.
    ctx.strokeStyle = 'rgba(38,32,48,0.85)';
    ctx.lineCap = 'round';
    for (const bird of this.birds) {
      const s = cam.project(bird.x, bird.y, bird.z);
      if (!s || s.depth > 1900) continue;
      const wing = Math.max(2.5, 2.6 * s.scale);
      const flap = Math.sin(time * 9 + bird.phase) * wing * 0.55;
      ctx.lineWidth = Math.max(1, 0.32 * s.scale);
      ctx.beginPath();
      ctx.moveTo(s.x - wing, s.y - flap);
      ctx.quadraticCurveTo(s.x - wing * 0.4, s.y + flap * 0.3, s.x, s.y);
      ctx.quadraticCurveTo(s.x + wing * 0.4, s.y + flap * 0.3, s.x + wing, s.y - flap);
      ctx.stroke();
    }
  }
}
