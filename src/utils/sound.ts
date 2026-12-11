// Lightweight Web Audio synthesizer for <1s micro-interaction feedback (respects mute toggle)

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
  delay = 0
) {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const sfx = {
  click(enabled: boolean) {
    if (!enabled) return;
    playTone(540, 0.06, 'triangle', 0.04);
  },
  complete(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 0.14, 'triangle', 0.07, 0);
    playTone(659.25, 0.16, 'triangle', 0.07, 0.07);
    playTone(783.99, 0.24, 'sine', 0.08, 0.14);
  },
  claim(enabled: boolean) {
    if (!enabled) return;
    playTone(587.33, 0.12, 'sine', 0.07, 0);
    playTone(880.0, 0.22, 'triangle', 0.08, 0.08);
    playTone(1174.66, 0.32, 'sine', 0.07, 0.16);
  },
  levelUp(enabled: boolean) {
    if (!enabled) return;
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((n, idx) => {
      playTone(n, 0.28, 'triangle', 0.08, idx * 0.085);
    });
  },
};
