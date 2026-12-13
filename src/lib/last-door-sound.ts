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
    // Ruido filtrado: el chasquido de la madera que se raja o revienta.
    const noise = (freq: number, dur: number, vol: number, at: number) => {
      const len = Math.ceil(ac.sampleRate * dur);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
      const src = ac.createBufferSource();
      const bp = ac.createBiquadFilter();
      const g = ac.createGain();
      src.buffer = buf;
      bp.type = "bandpass";
      bp.frequency.value = freq;
      bp.Q.value = 0.9;
      g.gain.value = vol;
      src.connect(bp).connect(g).connect(ac.destination);
      src.start(t + at);
    };
    if (kind === "clac") {
      // Encaje metálico y, enseguida, la llave que gira.
      tone(2400, 1400, 0.04, "square", 0.12, 0);
      tone(900, 600, 0.06, "triangle", 0.2, 0.03);
      tone(1500, 1100, 0.05, "square", 0.08, 0.32);
      tone(700, 500, 0.08, "triangle", 0.15, 0.36);
    } else if (kind === "crack") {
      // Crujido que avisa, chasquido seco y un golpe corto.
      tone(3000, 2400, 0.03, "square", 0.04, 0);
      noise(2600, 0.12, 0.6, 0.12);
      tone(140, 50, 0.25, "sine", 0.45, 0.12);
    } else if (kind === "break") {
      // Va sincronizado con la escena: crujidos mientras tiembla (0–0,3 s), estallido al reventar
      // (0,32 s) y los pedazos que tocan el suelo (~1,1 s).
      tone(3000, 2400, 0.03, "square", 0.04, 0);
      tone(2600, 2000, 0.03, "square", 0.04, 0.14);
      noise(1800, 0.35, 0.9, 0.32);
      noise(4200, 0.18, 0.35, 0.33);
      tone(110, 38, 0.45, "sine", 0.7, 0.32);
      [1.08, 1.15, 1.21, 1.3].forEach((at, i) => tone(2900 - i * 250, 2300 - i * 200, 0.035, "triangle", 0.07, at));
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
  if (kind === "crack" || kind === "break") navigator.vibrate?.(kind === "break" ? [15, 300, 90] : [10, 110, 30]);
}

// La respuesta tras un fallo suena sola, sin toque del alumno. Un <audio> así lo bloquean los
// navegadores (NotAllowedError, sobre todo iOS); por el AudioContext ya desbloqueado en «Empezar» sí suena.
let answer: AudioBufferSourceNode | null = null;

export async function playAnswerAudio(url: string): Promise<void> {
  const ac = audioContext();
  if (!ac) throw new Error("sin WebAudio");
  const buf = await ac.decodeAudioData(await (await fetch(url)).arrayBuffer());
  stopAnswerAudio();
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.connect(ac.destination);
  answer = src;
  return new Promise((resolve) => {
    src.onended = () => {
      if (answer === src) answer = null;
      resolve();
    };
    src.start();
  });
}

export function stopAnswerAudio() {
  try {
    answer?.stop();
  } catch {
    // ya había terminado
  }
  answer = null;
}
