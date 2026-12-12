// Sonidos de «La última puerta», sintetizados con WebAudio (sin archivos). Un solo AudioContext
// para los efectos y el micrófono (use-open-mic.ts); nace con el primer toque («Empezar»), porque
// Safari no deja arrancarlo sin un gesto. Vibración corta solo donde existe (Android).

let ctx: AudioContext | null = null;

export function audioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ctx ??= new Ctor();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export type DoorSound = "clac" | "crack" | "break" | "door" | "tick";

export function playDoorSound(kind: DoorSound) {
  const ac = audioContext();
  if (!ac) return;
  try {
    const t = ac.currentTime;
    const tone = (f1: number, f2: number, dur: number, type: OscillatorType, vol: number, at: number) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f1, t + at);
      o.frequency.exponentialRampToValueAtTime(f2, t + at + dur);
      g.gain.setValueAtTime(vol, t + at);
      g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
      o.connect(g).connect(ac.destination);
      o.start(t + at);
      o.stop(t + at + dur + 0.02);
    };
    if (kind === "clac") {
      // Encaje metálico y, enseguida, la llave que gira.
      tone(2400, 1400, 0.04, "square", 0.12, 0);
      tone(900, 600, 0.06, "triangle", 0.2, 0.03);
      tone(1500, 1100, 0.05, "square", 0.08, 0.32);
      tone(700, 500, 0.08, "triangle", 0.15, 0.36);
    } else if (kind === "crack") {
      tone(140, 50, 0.25, "sine", 0.5, 0);
      tone(3200, 1800, 0.03, "square", 0.07, 0.05);
      tone(2600, 1500, 0.03, "square", 0.05, 0.09);
    } else if (kind === "break") {
      tone(160, 60, 0.2, "sine", 0.45, 0);
      for (let i = 0; i < 6; i++) tone(1800 + i * 300, 900, 0.04, "square", 0.05, 0.04 + i * 0.035);
    } else if (kind === "door") {
      tone(70, 45, 1.3, "sawtooth", 0.06, 0.2);
      tone(523, 523, 0.6, "sine", 0.08, 1.2);
      tone(784, 784, 0.9, "sine", 0.07, 1.4);
    } else {
      tone(1200, 1100, 0.03, "sine", 0.0001, 0); // inaudible: solo desbloquea el contexto
    }
  } catch {
    // Sin sonido no se rompe el juego.
  }
  if (kind === "crack" || kind === "break") navigator.vibrate?.(kind === "break" ? [30, 40, 30] : 25);
}
