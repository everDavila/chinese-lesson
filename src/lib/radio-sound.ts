import { toneCurve } from "./tone-radio.ts";
import type { HuntTone } from "./tone-hunt.ts";

// Sonido de «La radio de Xiaomo» con WebAudio: la estática de fondo (continua mientras el
// fragmento sigue sin capturar), la señal que sigue al dedo, los efectos y la curva del
// jugador. La VOZ no va aquí: sale de `speakChinese` (audio pregenerado o voz del navegador).
// Todo es seguro en el servidor y sin WebAudio: no hace nada. iOS no tiene vibración.

let context: AudioContext | null = null;

function ctx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    context ??= new Ctor();
    if (context.state === "suspended") void context.resume();
    return context;
  } catch {
    return null;
  }
}

/** Desbloquea el audio con un gesto del jugador (los navegadores lo exigen). */
export function unlockRadioAudio() {
  ctx();
}

/** Frecuencia (Hz) de una altura relativa 0–1: una octava y un poco más. */
export const heightToHz = (h: number) => 130 * 2 ** (h * 1.1);

function noiseSource(c: AudioContext, seconds: number): AudioBufferSourceNode {
  const buffer = c.createBuffer(1, Math.floor(c.sampleRate * seconds), c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = c.createBufferSource();
  source.buffer = buffer;
  return source;
}

// ---------- Estática de fondo ----------

let staticNode: { source: AudioBufferSourceNode; gain: GainNode; c: AudioContext } | null = null;
const STATIC_LEVEL = { 1: 0.06, 2: 0.11, 3: 0.17 } as const;

/** Enciende la estática (1 leve, 2 media, 3 fuerte). Si ya suena, solo ajusta el volumen. */
export function startStatic(level: 1 | 2 | 3) {
  const c = ctx();
  if (!c) return;
  const level0 = STATIC_LEVEL[level];
  if (staticNode) {
    staticNode.gain.gain.setTargetAtTime(level0, c.currentTime, 0.05);
    return;
  }
  const source = noiseSource(c, 2);
  source.loop = true;
  const band = c.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 1800;
  band.Q.value = 0.4;
  const gain = c.createGain();
  gain.gain.value = 0;
  gain.gain.setTargetAtTime(level0, c.currentTime, 0.05);
  source.connect(band);
  band.connect(gain);
  gain.connect(c.destination);
  source.start();
  staticNode = { source, gain, c };
}

/** Corta la estática sin soltar el nodo: la siguiente `startStatic` la reanuda. */
export function cutStatic() {
  if (staticNode) staticNode.gain.gain.setTargetAtTime(0, staticNode.c.currentTime, 0.04);
}

export function stopStatic() {
  if (!staticNode) return;
  const { source, gain, c } = staticNode;
  staticNode = null;
  gain.gain.setTargetAtTime(0, c.currentTime, 0.04);
  try {
    source.stop(c.currentTime + 0.3);
  } catch {}
}

// ---------- Señal en vivo (sigue al dedo) ----------

let signal: { osc: OscillatorNode; gain: GainNode; c: AudioContext } | null = null;

export function startSignal(height: number) {
  const c = ctx();
  if (!c) return;
  stopSignal();
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "triangle";
  osc.frequency.value = heightToHz(height);
  gain.gain.setValueAtTime(0, c.currentTime);
  gain.gain.linearRampToValueAtTime(0.1, c.currentTime + 0.03);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start();
  signal = { osc, gain, c };
}

export function moveSignal(height: number) {
  if (signal) signal.osc.frequency.setTargetAtTime(heightToHz(height), signal.c.currentTime, 0.02);
}

export function stopSignal() {
  if (!signal) return;
  const { osc, gain, c } = signal;
  signal = null;
  gain.gain.setTargetAtTime(0, c.currentTime, 0.02);
  try {
    osc.stop(c.currentTime + 0.12);
  } catch {}
}

// ---------- Curvas y efectos ----------

const CONTOUR_SECONDS = 0.8;

/** Toca una curva de alturas (la del jugador o la de un tono). Resuelve al terminar. */
export function playHeights(heights: readonly number[]): Promise<void> {
  return new Promise((resolve) => {
    const c = ctx();
    if (!c || heights.length < 2) return resolve();
    try {
      const start = c.currentTime + 0.03;
      const osc = c.createOscillator();
      const lowpass = c.createBiquadFilter();
      const gain = c.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueCurveAtTime(Float32Array.from(heights, heightToHz), start, CONTOUR_SECONDS);
      lowpass.type = "lowpass";
      lowpass.frequency.value = 1400;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.2, start + 0.05);
      gain.gain.setValueAtTime(0.2, start + CONTOUR_SECONDS - 0.1);
      gain.gain.linearRampToValueAtTime(0, start + CONTOUR_SECONDS);
      osc.connect(lowpass);
      lowpass.connect(gain);
      gain.connect(c.destination);
      osc.onended = () => resolve();
      osc.start(start);
      osc.stop(start + CONTOUR_SECONDS + 0.05);
    } catch {
      resolve();
    }
  });
}

/** El tono sin la voz (apoyo si el dispositivo no tiene voz china). */
export const playToneHeights = (tone: HuntTone) => playHeights(toneCurve(tone, 32));

export type Sfx = "hit" | "near" | "miss" | "charge" | "win" | "dark";
const SFX: Record<Sfx, { notes: number[]; type: OscillatorType; volume: number }> = {
  hit: { notes: [660, 880], type: "sine", volume: 0.14 },
  near: { notes: [300, 260], type: "triangle", volume: 0.12 },
  miss: { notes: [200, 140], type: "square", volume: 0.1 },
  charge: { notes: [523, 659, 784], type: "triangle", volume: 0.12 },
  win: { notes: [523, 659, 784, 1047], type: "triangle", volume: 0.13 },
  dark: { notes: [330, 262, 196], type: "triangle", volume: 0.12 },
};

export function playSfx(kind: Sfx) {
  const c = ctx();
  if (!c) return;
  const { notes, type, volume } = SFX[kind];
  const t0 = c.currentTime + 0.01;
  notes.forEach((hz, i) => {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0, t0 + i * 0.09);
    gain.gain.linearRampToValueAtTime(volume, t0 + i * 0.09 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.09 + 0.18);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0 + i * 0.09);
    osc.stop(t0 + i * 0.09 + 0.2);
  });
}

/** Vibración corta (solo Android; iOS no la tiene). */
export function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {}
}
