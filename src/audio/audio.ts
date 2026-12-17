import { clamp01 } from "../simulation/math";
import { engine, useHotshop } from "../state/store";

/**
 * Small synthesised soundscape built entirely with the Web Audio API: a low
 * furnace rumble, a roaring glory hole, blowing air, glassy tool ticks and a
 * three note chime when a piece finishes annealing. Nothing is loaded from the
 * network. The context is created lazily on the first user gesture and every
 * call is guarded so audio failures never reach the rest of the app.
 */

type NoiseKind = "rumble" | "roar" | "hiss";

class HotshopAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: Record<NoiseKind, AudioBufferSourceNode> = {} as Record<NoiseKind, AudioBufferSourceNode>;
  private gains: Record<NoiseKind, GainNode> = {} as Record<NoiseKind, GainNode>;
  private filters: Record<NoiseKind, BiquadFilterNode> = {} as Record<NoiseKind, BiquadFilterNode>;
  private lastPulse = 0;
  private lastPhase = "empty";
  private lastStage = "gather";
  private unlocked = false;
  private failed = false;

  get active(): boolean {
    return this.unlocked && this.ctx !== null;
  }

  /** Call from a click / key / touch handler to satisfy autoplay policies. */
  unlock(): void {
    if (this.failed) return;
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) {
          this.failed = true;
          return;
        }
        const ctx = new Ctor();
        this.ctx = ctx;
        const master = ctx.createGain();
        master.gain.value = 0;
        master.connect(ctx.destination);
        this.master = master;
        this.buildNoise(ctx, master, "rumble", 78, "lowpass", 0.9);
        this.buildNoise(ctx, master, "roar", 340, "bandpass", 0.8);
        this.buildNoise(ctx, master, "hiss", 2100, "highpass", 0.7);
      }
      if (this.ctx.state === "suspended") void this.ctx.resume();
      this.unlocked = true;
    } catch {
      this.failed = true;
    }
  }

  private buildNoise(
    ctx: AudioContext,
    dest: AudioNode,
    kind: NoiseKind,
    freq: number,
    type: BiquadFilterType,
    q: number,
  ): void {
    const seconds = 2;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Brown-ish noise for the rumble, whiter noise for the other layers.
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      if (kind === "rumble") {
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      } else {
        data[i] = white;
      }
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start();
    this.noise[kind] = src;
    this.filters[kind] = filter;
    this.gains[kind] = gain;
  }

  private ping(freq: number, duration: number, gainPeak: number, type: OscillatorType = "sine", delay = 0): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    try {
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + duration + 0.05);
    } catch {
      // Ignore any scheduler failure.
    }
  }

  /** Advance audio state. Call once per animation frame. */
  sync(): void {
    const st = useHotshop.getState();
    // Detect completion and tool hits even before audio is unlocked.
    const phase = engine.phase;
    const stage = engine.stage;
    const pulse = engine.toolPulse;
    const gainedPulse = pulse > this.lastPulse + 0.35;
    this.lastPulse = pulse;
    const completed = phase === "finished" && this.lastPhase !== "finished";
    const stageChanged = stage !== this.lastStage;
    this.lastPhase = phase;
    this.lastStage = stage;

    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || !this.unlocked) return;
    try {
      const muted = st.muted || st.paused;
      const now = ctx.currentTime;
      const targetMaster = muted ? 0 : 0.5;
      master.gain.setTargetAtTime(targetMaster, now, 0.12);
      if (muted) return;

      const act = engine.activityKind;
      const reheatIntensity = act === "reheat" ? 1 : act === "gather" ? 0.45 : 0;
      const weld = clamp01(engine.workability);
      const hotness = clamp01((engine.temperature - 200) / 1000);
      const rumble = 0.55 + 0.3 * hotness + 0.1 * Math.sin(now * 1.7);
      const roar = 0.14 + reheatIntensity * 0.85 + (engine.phase === "annealing" ? 0.1 * (1 - engine.annealProgress) : 0);
      const hiss = engine.pressure * 0.5 + (act === "transfer" ? 0.08 : 0);

      this.gains.rumble.gain.setTargetAtTime(rumble * 0.55, now, 0.25);
      this.gains.roar.gain.setTargetAtTime(roar * 0.42, now, 0.18);
      this.gains.hiss.gain.setTargetAtTime(hiss * 0.22, now, 0.08);
      this.filters.roar.frequency.setTargetAtTime(300 + reheatIntensity * 260 + weld * 60, now, 0.3);
      this.filters.hiss.frequency.setTargetAtTime(1800 + engine.pressure * 1400, now, 0.1);

      if (gainedPulse) {
        // Glassy tick: two detuned partials.
        this.ping(1280 + Math.random() * 160, 0.22, 0.12, "triangle");
        this.ping(2140 + Math.random() * 220, 0.16, 0.06, "sine", 0.01);
      }
      if (stageChanged && !completed) {
        this.ping(660, 0.32, 0.08, "sine");
        this.ping(880, 0.4, 0.06, "sine", 0.09);
      }
      if (completed) {
        this.ping(523.25, 0.7, 0.11, "sine");
        this.ping(659.25, 0.8, 0.1, "sine", 0.16);
        this.ping(783.99, 0.9, 0.1, "sine", 0.32);
        this.ping(1046.5, 1.2, 0.08, "sine", 0.5);
      }
    } catch {
      // Never let audio scheduling throw into the frame loop.
    }
  }
}

export const audio = new HotshopAudio();
