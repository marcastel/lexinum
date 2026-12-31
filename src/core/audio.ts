let ctx: AudioContext | null = null;

function playTone(freq: number, durationSec: number, type: OscillatorType = 'sine'): void {
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === 'suspended') void ctx.resume();

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.08, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + durationSec);
}

export function playCue(kind: 'click' | 'success' | 'error', enabled: boolean): void {
  if (!enabled) return;
  if (kind === 'click') playTone(520, 0.05, 'triangle');
  else if (kind === 'success') playTone(880, 0.18, 'sine');
  else playTone(190, 0.22, 'sawtooth');
}
