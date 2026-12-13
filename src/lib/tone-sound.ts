import type { HuntTone } from "./tone-hunt.ts";

// «Sonido de práctica» del Cazador de tonos: la melodía del tono sin la sílaba,
// con un oscilador de WebAudio. Funciona en cualquier dispositivo, también sin voz
// china instalada, y enseña el contorno tal cual (alto-plano, sube, baja-sube,
// baja). No es la pronunciación real: es el apoyo, no un sustituto de la voz.

/** Niveles de altura 1 (grave) a 5 (agudo), la escala habitual de los tonos del mandarín. */
const LEVELS: Record<HuntTone, { at: number; level: number }[]> = {
  1: [{ at: 0, level: 5 }, { at: 1, level: 5 }], // 55
  2: [{ at: 0, level: 3 }, { at: 1, level: 5 }], // 35
  3: [{ at: 0, level: 2 }, { at: 0.45, level: 1 }, { at: 1, level: 4 }], // 214
  4: [{ at: 0, level: 5 }, { at: 1, level: 1 }], // 51
};

const BASE_HZ = 150;
const OCTAVE_LEVELS = 4; // de 1 a 5 hay una octava

/** Puntos (tiempo relativo 0–1, frecuencia en Hz) del contorno de un tono. */
export function toneContour(tone: HuntTone): { at: number; hz: number }[] {
  return LEVELS[tone].map(({ at, level }) => ({ at, hz: BASE_HZ * 2 ** ((level - 1) / OCTAVE_LEVELS) }));
}

export const CONTOUR_SECONDS = 0.8;

let context: AudioContext | null = null;

/** Toca el contorno del tono. Resuelve al terminar (o enseguida si el navegador no tiene WebAudio). */
export function playToneContour(tone: HuntTone): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve();
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return resolve();
    try {
      context ??= new Ctor();
      if (context.state === "suspended") void context.resume();
      const now = context.currentTime;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = "triangle";
      const points = toneContour(tone);
      osc.frequency.setValueAtTime(points[0].hz, now);
      for (const p of points.slice(1)) osc.frequency.linearRampToValueAtTime(p.hz, now + p.at * CONTOUR_SECONDS);
      // Entrada y salida suaves, para que no suene a clic.
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.05);
      gain.gain.setValueAtTime(0.22, now + CONTOUR_SECONDS - 0.08);
      gain.gain.linearRampToValueAtTime(0, now + CONTOUR_SECONDS);
      osc.connect(gain).connect(context.destination);
      osc.onended = () => resolve();
      osc.start(now);
      osc.stop(now + CONTOUR_SECONDS + 0.02);
    } catch {
      resolve();
    }
  });
}

// Qué sonido usar. «auto»: la voz del dispositivo si hay voz china y, si no, el sonido de práctica.
export type SoundPref = "auto" | "voz" | "practica";
const KEY = "renshi:lab:cazador-tonos:sonido";
const listeners = new Set<() => void>();
export const soundPrefStore = {
  subscribe(cb: () => void) {
    listeners.add(cb);
    return () => void listeners.delete(cb);
  },
  snapshot(): SoundPref {
    try {
      const v = localStorage.getItem(KEY);
      return v === "voz" || v === "practica" ? v : "auto";
    } catch {
      return "auto";
    }
  },
  serverSnapshot: (): SoundPref => "auto",
  set(pref: SoundPref) {
    try {
      localStorage.setItem(KEY, pref);
    } catch {}
    listeners.forEach((l) => l());
  },
};
