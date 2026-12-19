// All sound is synthesised live: the little engine, slipstream wind, ring chimes,
// touchdown thuds and a slow dawn pad. Nothing loads, nothing phones home.

export class AudioSynth {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.started = false;
  }

  // Browsers insist on a gesture first; the game calls this on the first key or click.
  ensureStarted() {
    if (this.started) { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    this.master.connect(this.ctx.destination);

    // Engine: two detuned saws through a lowpass, pitch following the throttle.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'square';
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    this.engineOsc2.start();

    // Wind: filtered noise, loudness following airspeed.
    const noiseBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = noiseBuffer;
    const windSource = this.ctx.createBufferSource();
    windSource.buffer = noiseBuffer;
    windSource.loop = true;
    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 700;
    this.windFilter.Q.value = 0.6;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;
    windSource.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    windSource.start();

    this.started = true;
    this.padTimer = 0;
    this.padChord = 0;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.85;
    return this.muted;
  }

  update(dt, plane, flying) {
    if (!this.started) return;
    const t = this.ctx.currentTime;
    const rpm = flying ? 34 + plane.throttle * 96 + plane.speed * 0.22 : 0;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(rpm * 0.5 + 2, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(300 + plane.throttle * 900, t, 0.1);
    this.engineGain.gain.setTargetAtTime(flying ? 0.028 + plane.throttle * 0.075 : 0, t, 0.12);
    this.windGain.gain.setTargetAtTime(flying ? Math.min(0.16, plane.speed * 0.0016) : 0, t, 0.2);
    this.windFilter.frequency.setTargetAtTime(420 + plane.speed * 9, t, 0.2);
    // A slow two-chord pad under everything, quiet enough to forget.
    this.padTimer -= dt;
    if (flying && this.padTimer <= 0) {
      this.padTimer = 7;
      const chords = [[220, 277.2, 329.6], [196, 246.9, 293.7], [174.6, 220, 261.6], [196, 261.6, 329.6]];
      const chord = chords[this.padChord++ % chords.length];
      for (const freq of chord) this.padNote(freq, 7.5);
    }
  }

  padNote(freq, seconds) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = this.ctx.createGain();
    const t = this.ctx.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.016, t + 2.2);
    gain.gain.linearRampToValueAtTime(0, t + seconds);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t); osc.stop(t + seconds + 0.1);
  }

  chime(bright = true) {
    if (!this.started) return;
    const notes = bright ? [880, 1318.5] : [659.3, 987.8];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = this.ctx.createGain();
      const t = this.ctx.currentTime + i * 0.09;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.14, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
      osc.connect(gain); gain.connect(this.master);
      osc.start(t); osc.stop(t + 0.9);
    });
  }

  thud(hard) {
    if (!this.started) return;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = hard ? 260 : 160;
    const gain = this.ctx.createGain();
    const t = this.ctx.currentTime;
    gain.gain.setValueAtTime(hard ? 0.5 : 0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (hard ? 0.55 : 0.32));
    source.connect(filter); filter.connect(gain); gain.connect(this.master);
    source.start(t); source.stop(t + 0.6);
    if (hard) this.chime(false);
  }

  stallWarning() {
    if (!this.started) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 1180;
    const gain = this.ctx.createGain();
    const t = this.ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.05, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t); osc.stop(t + 0.25);
  }
}
