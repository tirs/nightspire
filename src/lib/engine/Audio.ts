export class AudioBus {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = false;

  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
    this.ctx = ctx;
    this.master = master;
  }

  hit(heavy = false): void {
    this.noise(heavy ? 0.12 : 0.07, heavy ? 180 : 320, 0.18);
    this.tone(heavy ? 90 : 140, heavy ? 0.1 : 0.06, "square", 0.08);
  }

  swing(): void {
    this.noise(0.05, 900, 0.08);
  }

  dodge(): void {
    this.noise(0.08, 500, 0.1);
  }

  hurt(): void {
    this.tone(110, 0.12, "sawtooth", 0.1);
  }

  pickup(): void {
    this.tone(520, 0.08, "triangle", 0.08);
    this.tone(780, 0.1, "triangle", 0.06);
  }

  ui(): void {
    this.tone(340, 0.04, "sine", 0.05);
  }

  level(): void {
    this.tone(392, 0.12, "triangle", 0.08);
    this.tone(523, 0.16, "triangle", 0.08);
    this.tone(659, 0.2, "triangle", 0.07);
  }

  death(): void {
    this.tone(80, 0.4, "sawtooth", 0.12);
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    gain: number,
  ): void {
    if (!this.ctx || !this.master || this.muted) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.value = gain;
    g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start();
    osc.stop(this.ctx.currentTime + dur);
  }

  private noise(dur: number, cutoff: number, gain: number): void {
    if (!this.ctx || !this.master || this.muted) return;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start();
  }
}
