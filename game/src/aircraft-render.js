// The aircraft herself: a cream-and-teal dawn-patrol monoplane drawn as layered vector
// shapes in chase view, plus a cockpit view with a lit panel for pilots who prefer it.

export function drawAircraftShadow(ctx, cam, plane, groundY) {
  const p = cam.project(plane.x, groundY + 0.6, plane.z);
  if (!p || plane.altitude > 320) return;
  const fade = Math.max(0, 0.34 - plane.altitude / 1100);
  const w = 13 * p.scale, h = 4.4 * p.scale;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(-plane.bank * 0.4);
  ctx.fillStyle = `rgba(20,26,34,${fade.toFixed(3)})`;
  ctx.beginPath(); ctx.ellipse(0, 0, w, h, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, h * 0.4, w * 0.24, h * 1.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Chase view: the plane sits low-centre, banking and pitching with the flight model.
export function drawAircraft(ctx, width, height, plane, time) {
  const cx = width / 2;
  const cy = height * 0.60 - plane.pitch * height * 0.10;
  const s = Math.min(width, height) / 720;          // design unit
  const bob = plane.onGround ? Math.abs(Math.sin(time * 22)) * Math.min(2.2, plane.speed * 0.05) : Math.sin(time * 1.7) * 2.2;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.rotate(plane.bank * 0.92);
  ctx.scale(s, s);

  const cream = '#f3e9d2', creamShade = '#d9c8a6', teal = '#177e7a', tealDark = '#0f5f5e';
  const orange = '#e8722a', ink = '#26313d';

  // Propeller blur disc at the nose, with two blade ghosts sweeping through it.
  const propY = -118, propR = 86;
  const disc = ctx.createRadialGradient(0, propY, 6, 0, propY, propR);
  disc.addColorStop(0, 'rgba(240,235,225,0.10)');
  disc.addColorStop(0.82, 'rgba(240,235,225,0.20)');
  disc.addColorStop(0.97, 'rgba(255,244,220,0.42)');
  disc.addColorStop(1, 'rgba(255,244,220,0)');
  ctx.save();
  ctx.translate(0, propY);
  ctx.scale(1, 0.30);
  ctx.fillStyle = disc;
  ctx.beginPath(); ctx.arc(0, 0, propR, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  for (let i = 0; i < 2; i++) {
    const a = plane.propAngle + i * Math.PI;
    ctx.save();
    ctx.translate(0, propY);
    ctx.rotate(Math.cos(a) * 0.0);
    ctx.scale(1, 0.30);
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(52,44,40,0.55)';
    ctx.beginPath();
    ctx.ellipse(propR * 0.52, 0, propR * 0.48, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,205,110,0.8)';
    ctx.beginPath(); ctx.ellipse(propR * 0.93, 0, 8, 7.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Main wing: one tapered shape with teal top, orange tips and aileron lines.
  const wing = (mirror) => {
    ctx.save();
    ctx.scale(mirror, 1);
    const grad = ctx.createLinearGradient(0, -46, 0, 26);
    grad.addColorStop(0, '#1d948e');
    grad.addColorStop(1, tealDark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(16, -42);
    ctx.lineTo(196, -16);            // leading edge to the tip
    ctx.quadraticCurveTo(214, -10, 210, 2);
    ctx.lineTo(188, 16);
    ctx.lineTo(18, 22);              // trailing edge back to the root
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = orange;
    ctx.beginPath();
    ctx.moveTo(168, -21); ctx.lineTo(196, -16);
    ctx.quadraticCurveTo(214, -10, 210, 2);
    ctx.lineTo(188, 16); ctx.lineTo(166, 13);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(10,50,50,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(70, -34); ctx.lineTo(72, 19); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(128, -27); ctx.lineTo(130, 16); ctx.stroke();
    // Sunlit leading edge.
    ctx.strokeStyle = 'rgba(255,214,150,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(18, -42); ctx.lineTo(196, -16); ctx.stroke();
    ctx.restore();
  };
  wing(-1); wing(1);

  // Tailplane.
  for (const mirror of [-1, 1]) {
    ctx.save(); ctx.scale(mirror, 1);
    ctx.fillStyle = teal;
    ctx.beginPath();
    ctx.moveTo(8, 96); ctx.lineTo(84, 106);
    ctx.quadraticCurveTo(94, 110, 88, 118);
    ctx.lineTo(10, 120);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = orange;
    ctx.beginPath();
    ctx.moveTo(66, 103); ctx.lineTo(84, 106);
    ctx.quadraticCurveTo(94, 110, 88, 118); ctx.lineTo(64, 117);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // Fuselage: a tapered teardrop from spinner to tail, dawn-lit on the right flank.
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, creamShade);
  body.addColorStop(0.42, cream);
  body.addColorStop(0.78, '#fff6e0');
  body.addColorStop(1, '#e8d3ac');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -126);
  ctx.bezierCurveTo(30, -118, 36, -78, 33, -34);
  ctx.bezierCurveTo(30, 22, 20, 74, 10, 112);
  ctx.quadraticCurveTo(0, 124, -10, 112);
  ctx.bezierCurveTo(-20, 74, -30, 22, -33, -34);
  ctx.bezierCurveTo(-36, -78, -30, -118, 0, -126);
  ctx.closePath(); ctx.fill();
  // Cheatline stripe.
  ctx.fillStyle = orange;
  ctx.beginPath();
  ctx.moveTo(-32, -30); ctx.quadraticCurveTo(0, -18, 32, -30);
  ctx.lineTo(31, -16); ctx.quadraticCurveTo(0, -5, -31, -16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = teal;
  ctx.beginPath();
  ctx.moveTo(-31, -14); ctx.quadraticCurveTo(0, -3, 31, -14);
  ctx.lineTo(30, -7); ctx.quadraticCurveTo(0, 3, -30, -7);
  ctx.closePath(); ctx.fill();

  // Engine cowling and spinner.
  const cowl = ctx.createLinearGradient(-30, 0, 30, 0);
  cowl.addColorStop(0, '#0d4f4e'); cowl.addColorStop(0.55, teal); cowl.addColorStop(1, '#27a49c');
  ctx.fillStyle = cowl;
  ctx.beginPath();
  ctx.moveTo(0, -126);
  ctx.bezierCurveTo(28, -119, 34, -92, 33, -62);
  ctx.quadraticCurveTo(0, -50, -33, -62);
  ctx.bezierCurveTo(-34, -92, -28, -119, 0, -126);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = orange;
  ctx.beginPath(); ctx.ellipse(0, -122, 9, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,210,0.9)';
  ctx.beginPath(); ctx.ellipse(-3, -127, 3.4, 5, -0.3, 0, Math.PI * 2); ctx.fill();

  // Canopy: dark glass with a dawn glint and the pilot's silhouette.
  const glass = ctx.createLinearGradient(-20, -58, 20, 6);
  glass.addColorStop(0, '#9fd4e8');
  glass.addColorStop(0.35, '#2c5a74');
  glass.addColorStop(1, '#16283a');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(0, -56);
  ctx.bezierCurveTo(19, -52, 22, -26, 19, 2);
  ctx.quadraticCurveTo(0, 12, -19, 2);
  ctx.bezierCurveTo(-22, -26, -19, -52, 0, -56);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(24,20,26,0.85)';
  ctx.beginPath(); ctx.ellipse(0, -16, 8.5, 10, 0, 0, Math.PI * 2); ctx.fill();   // helmet
  ctx.fillStyle = '#7a4a34';
  ctx.beginPath(); ctx.ellipse(0, -4, 11, 8, 0, 0, Math.PI); ctx.fill();          // shoulders
  ctx.fillStyle = 'rgba(255,236,200,0.75)';
  ctx.beginPath(); ctx.ellipse(9, -40, 4.5, 13, 0.35, 0, Math.PI * 2); ctx.fill(); // glint
  ctx.strokeStyle = 'rgba(20,34,44,0.8)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-19, -24); ctx.quadraticCurveTo(0, -17, 19, -24); ctx.stroke();

  // Fin and rudder, with the dawn sun roundel.
  ctx.fillStyle = teal;
  ctx.beginPath();
  ctx.moveTo(-3, 66);
  ctx.quadraticCurveTo(2, 96, 3, 122);
  ctx.lineTo(-6, 122);
  ctx.quadraticCurveTo(-8, 92, -3, 66);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = orange;
  ctx.beginPath(); ctx.arc(-1, 104, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe9b8';
  ctx.beginPath(); ctx.arc(-1, 104, 3.4, 0, Math.PI * 2); ctx.fill();

  // Registration along the rear fuselage.
  ctx.save();
  ctx.translate(15, 58);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = ink;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MUARA-7', 0, 0);
  ctx.restore();

  // Fixed gear with spats, tucked under the wing roots.
  if (plane.gearDown) {
    for (const mirror of [-1, 1]) {
      ctx.save(); ctx.scale(mirror, 1);
      ctx.strokeStyle = '#4a4238'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(30, 16); ctx.lineTo(52, 44); ctx.stroke();
      ctx.fillStyle = tealDark;
      ctx.beginPath(); ctx.ellipse(54, 48, 10, 15, 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1c1c22';
      ctx.beginPath(); ctx.ellipse(54, 56, 7.5, 10, 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c8ccd2';
      ctx.beginPath(); ctx.arc(54, 56, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  // Navigation lights: port red, starboard green, tail strobe.
  const blink = (time % 1.4) < 0.12;
  navLight(ctx, -208, -4, '#ff4a3c', 0.85);
  navLight(ctx, 208, -4, '#3cff7a', 0.85);
  if (blink) navLight(ctx, 0, 120, '#ffffff', 1);
  ctx.restore();
}

function navLight(ctx, x, y, colour, strength) {
  const glow = ctx.createRadialGradient(x, y, 1, x, y, 17);
  glow.addColorStop(0, colour);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save();
  ctx.globalAlpha = strength;
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Cockpit view: glareshield, lit dials, the nose and prop ahead, canopy frame.
export function drawCockpit(ctx, width, height, plane, time) {
  const cx = width / 2;
  // Nose and propeller ahead of the windscreen.
  const noseY = height * 0.70;
  ctx.save();
  ctx.translate(cx, noseY);
  ctx.rotate(plane.bank * 0.25);
  const propR = Math.min(width, height) * 0.24;
  const disc = ctx.createRadialGradient(0, 0, 8, 0, 0, propR);
  disc.addColorStop(0, 'rgba(240,235,225,0.06)');
  disc.addColorStop(0.9, 'rgba(255,244,220,0.20)');
  disc.addColorStop(1, 'rgba(255,244,220,0)');
  ctx.fillStyle = disc;
  ctx.beginPath(); ctx.arc(0, 0, propR, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 2; i++) {
    const a = plane.propAngle + i * Math.PI;
    ctx.save(); ctx.rotate(a);
    ctx.fillStyle = 'rgba(52,44,40,0.34)';
    ctx.beginPath(); ctx.ellipse(propR * 0.52, 0, propR * 0.48, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  const cowl = ctx.createLinearGradient(-90, 0, 90, 0);
  cowl.addColorStop(0, '#0d4f4e'); cowl.addColorStop(0.55, '#177e7a'); cowl.addColorStop(1, '#27a49c');
  ctx.fillStyle = cowl;
  ctx.beginPath();
  ctx.moveTo(-64, 130);
  ctx.quadraticCurveTo(-52, 6, 0, -6);
  ctx.quadraticCurveTo(52, 6, 64, 130);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8722a';
  ctx.beginPath(); ctx.ellipse(0, 0, 15, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Instrument panel across the bottom, dials lit amber.
  const panelY = height * 0.80;
  const panel = ctx.createLinearGradient(0, panelY, 0, height);
  panel.addColorStop(0, '#33302e');
  panel.addColorStop(0.14, '#211f22');
  panel.addColorStop(1, '#141316');
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, panelY + 34);
  ctx.quadraticCurveTo(cx, panelY - 30, width, panelY + 34);
  ctx.lineTo(width, height);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,200,130,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, panelY + 34);
  ctx.quadraticCurveTo(cx, panelY - 30, width, panelY + 34);
  ctx.stroke();

  const dials = [
    { label: 'KNOTS', value: plane.speedKnots, max: 200 },
    { label: 'ALT FT', value: plane.altitudeFeet, max: 3000 },
    { label: 'RPM', value: plane.throttle * 24, max: 27, digits: 1 },
    { label: 'FUEL', value: plane.fuel, max: 100 },
    { label: 'HULL', value: plane.hull, max: 100 },
  ];
  const dialR = Math.min(54, width * 0.045);
  dials.forEach((dial, i) => {
    const x = cx + (i - 2) * dialR * 2.45;
    const y = panelY + dialR + 26;
    drawPanelDial(ctx, x, y, dialR, dial);
  });
  // Canopy frame pillars.
  ctx.strokeStyle = 'rgba(28,30,36,0.92)';
  ctx.lineWidth = Math.max(10, width * 0.012);
  ctx.beginPath(); ctx.moveTo(width * 0.06, height); ctx.lineTo(width * 0.20, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(width * 0.94, height); ctx.lineTo(width * 0.80, 0); ctx.stroke();
  ctx.lineWidth = Math.max(6, width * 0.006);
  ctx.beginPath(); ctx.moveTo(width * 0.20, 0); ctx.quadraticCurveTo(cx, height * 0.05, width * 0.80, 0); ctx.stroke();
}

function drawPanelDial(ctx, x, y, r, dial) {
  ctx.fillStyle = '#0c0d10';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a7a5c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,205,130,0.9)';
  ctx.fillStyle = 'rgba(255,220,170,0.95)';
  ctx.font = `700 ${Math.max(9, r * 0.24)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const inner = r * 0.78, outer = r * 0.92;
    ctx.lineWidth = i % 5 === 0 ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
    ctx.lineTo(x + Math.cos(a) * outer, y + Math.sin(a) * outer);
    ctx.stroke();
  }
  const frac = Math.max(0, Math.min(1, dial.value / dial.max));
  const needle = Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(needle) * r * 0.16, y - Math.sin(needle) * r * 0.16);
  ctx.lineTo(x + Math.cos(needle) * r * 0.80, y + Math.sin(needle) * r * 0.80);
  ctx.stroke();
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath(); ctx.arc(x, y, r * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,220,170,0.95)';
  ctx.fillText(dial.label, x, y + r * 0.52);
  ctx.font = `700 ${Math.max(11, r * 0.34)}px system-ui, sans-serif`;
  ctx.fillText(dial.digits ? dial.value.toFixed(dial.digits) : String(Math.round(dial.value)), x, y - r * 0.34);
}
