let ctx: AudioContext | null = null;
type Cue = 'tap' | 'build' | 'deny' | 'alarm' | 'good';
const CUES: Record<Cue, [number, number, number, OscillatorType][]> = {
  tap: [[320, 0, 0.04, 'triangle']],
  build: [[110, 0, 0.12, 'square'], [165, 0.09, 0.12, 'square']],
  deny: [[150, 0, 0.12, 'sawtooth']],
  alarm: [[520, 0, 0.22, 'square'], [390, 0.26, 0.22, 'square'], [520, 0.52, 0.22, 'square']],
  good: [[392, 0, 0.1, 'triangle'], [523, 0.1, 0.1, 'triangle'], [659, 0.2, 0.2, 'triangle']],
};
export function play(cue: Cue) {
  try {
    ctx ??= new AudioContext();
    const t = ctx.currentTime;
    for (const [f, at, len, type] of CUES[cue]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(type === 'triangle' ? 0.08 : 0.025, t + at);
      g.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
      o.connect(g).connect(ctx.destination);
      o.start(t + at); o.stop(t + at + len);
    }
  } catch { /* 소리를 낼 수 없는 환경이면 조용히 넘어간다 */ }
}
