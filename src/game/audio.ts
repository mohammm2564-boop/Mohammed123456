import { RADIO_STATIONS } from '../data/radio';

export class HighwayAudio {
  private ctx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSub: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineStarted = false;

  private radioEl: HTMLAudioElement | null = null;
  private radioTimer: number | null = null;
  private radioNoteIdx = 0;

  public muted = false;
  public musicEnabled = true;
  public radioIndex = 0;

  public unlock(): AudioContext | null {
    if (this.muted) return null;
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      if (!this.ctx) this.ctx = new AC();
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      if (!this.engineStarted && this.ctx) this.initEngine();
      return this.ctx;
    } catch {
      return null;
    }
  }

  private initEngine(): void {
    if (!this.ctx || this.engineStarted) return;
    try {
      const osc = this.ctx.createOscillator();
      const sub = this.ctx.createOscillator();
      const flt = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 50;
      sub.type = 'triangle';
      sub.frequency.value = 25;
      flt.type = 'lowpass';
      flt.frequency.value = 250;
      gain.gain.value = 0.0001;
      osc.connect(flt);
      sub.connect(flt);
      flt.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      sub.start();
      this.engineOsc = osc;
      this.engineSub = sub;
      this.engineGain = gain;
      this.engineStarted = true;
    } catch {
      // ignore
    }
  }

  public updateEngine(speedRatio: number, active: boolean): void {
    if (!this.ctx || !this.engineStarted || !this.engineGain || !this.engineOsc) return;
    const now = this.ctx.currentTime;
    if (this.muted || !active) {
      this.engineGain.gain.setTargetAtTime(0.0001, now, 0.08);
      return;
    }
    const r = Math.max(0, Math.min(1.2, speedRatio));
    const f = 46 + r * 116;
    this.engineOsc.frequency.setTargetAtTime(f, now, 0.06);
    this.engineSub!.frequency.setTargetAtTime(f * 0.5, now, 0.06);
    this.engineGain.gain.setTargetAtTime(0.02 + Math.min(1, r) * 0.045, now, 0.08);
  }

  public applyRadioSettings(muted: boolean, musicEnabled: boolean, radioIndex: number, isPlayingScreen: boolean): void {
    this.muted = muted;
    this.musicEnabled = musicEnabled;
    this.radioIndex = radioIndex % RADIO_STATIONS.length;
    if (muted || !musicEnabled || !isPlayingScreen) {
      this.stopRadio();
      return;
    }
    this.startRadio();
  }

  public startRadio(): void {
    this.stopRadio();
    if (this.muted || !this.musicEnabled) return;
    const st = RADIO_STATIONS[this.radioIndex] || RADIO_STATIONS[0];

    // If real MP3/OGG URL is provided in src/data/radio.ts, play it cleanly
    if (st.audioUrl) {
      try {
        this.radioEl = new Audio(st.audioUrl);
        this.radioEl.loop = true;
        this.radioEl.volume = 0.28;
        this.radioEl.play().catch(() => this.startSynthRadio(st.synthScale, st.tempoMs));
        return;
      } catch {
        // fall through to synth
      }
    }
    this.startSynthRadio(st.synthScale, st.tempoMs);
  }

  private startSynthRadio(scale: number[], tempoMs: number): void {
    this.radioNoteIdx = 0;
    const playNote = () => {
      if (this.muted || !this.musicEnabled) return;
      const ctx = this.unlock();
      if (!ctx) return;
      try {
        const freq = scale[this.radioNoteIdx % scale.length];
        this.radioNoteIdx++;
        const now = ctx.currentTime;
        // Soft oud-like plucked tone
        const osc = ctx.createOscillator();
        const flt = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(1100, now);
        flt.frequency.exponentialRampToValueAtTime(320, now + 0.35);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.032, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
        osc.connect(flt);
        flt.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.4);
      } catch {
        // ignore
      }
    };
    playNote();
    this.radioTimer = window.setInterval(playNote, tempoMs);
  }

  public stopRadio(): void {
    if (this.radioTimer !== null) {
      window.clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    if (this.radioEl) {
      try {
        this.radioEl.pause();
        this.radioEl.src = '';
      } catch {
        // ignore
      }
      this.radioEl = null;
    }
  }

  public horn(): void {
    const ctx = this.unlock();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      [392, 493.88].forEach((f) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.075, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now);
        o.stop(now + 0.26);
      });
    } catch {
      // ignore
    }
  }

  public crash(intensity = 0.6): void {
    const ctx = this.unlock();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(140, now);
      o.frequency.exponentialRampToValueAtTime(36, now + 0.16);
      g.gain.setValueAtTime(0.08 + intensity * 0.12, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(now);
      o.stop(now + 0.2);
    } catch {
      // ignore
    }
  }

  public checkpoint(): void {
    const ctx = this.unlock();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((f, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        const t = now + i * 0.07;
        o.type = 'triangle';
        o.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.09, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(t);
        o.stop(t + 0.24);
      });
    } catch {
      // ignore
    }
  }

  public tick(pitch = 600): void {
    const ctx = this.unlock();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(pitch, now);
      g.gain.setValueAtTime(0.035, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(now);
      o.stop(now + 0.06);
    } catch {
      // ignore
    }
  }

  public dispose(): void {
    this.stopRadio();
    try {
      this.engineOsc?.stop();
      this.engineSub?.stop();
      this.ctx?.close().catch(() => {});
    } catch {
      // ignore
    }
    this.ctx = null;
    this.engineStarted = false;
  }
}
