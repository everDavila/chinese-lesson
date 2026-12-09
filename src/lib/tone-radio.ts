import type { HuntItem, HuntTone } from "./tone-hunt.ts";

// Piloto «La radio de Xiaomo» (rediseño de Cazador de tonos, BRIEF-LA-RADIO.md).
// Lógica pura, probable sin navegador: plantillas de los cuatro tonos, comparación
// del trazo con la plantilla, niveles y fragmentos, y las cargas de batería.
// Los umbrales de acierto están SIN CALIBRAR: se ajustan jugando con el dedo real.

export type { HuntItem, HuntTone };
export const RADIO_TONES: readonly HuntTone[] = [1, 2, 3, 4];

export const CHARGES = 3;
/** Cada tantos aciertos seguidos se recupera una carga. */
export const HEAL_EVERY = 3;
/** Tiempo para EMPEZAR a trazar. Se pausa mientras suena el audio y mientras el dedo está en pantalla. */
export const START_MS = 6000;
export const SAMPLES = 12;
/** Error medio (0–1, sobre la altura) por debajo del cual el trazo cuenta como acierto. */
export const HIT_ERROR = 0.17;
/** Por debajo de este error, un fallo es «cerca»: reintento gratis. */
export const NEAR_ERROR = 0.3;
export const MIN_POINTS = 8;
/** Lo que debe recorrer el trazo en horizontal (fracción del ancho) para contar. */
export const MIN_SPAN = 0.35;

// Altura relativa (0 grave, 1 agudo) en función del tiempo (0–1): 55, 35, 214 y 51.
const SHAPES: Record<HuntTone, readonly (readonly [number, number])[]> = {
  1: [[0, 0.8], [1, 0.8]],
  2: [[0, 0.35], [1, 0.8]],
  3: [[0, 0.42], [0.4, 0.08], [1, 0.66]],
  4: [[0, 0.9], [1, 0.1]],
};

export function toneHeight(tone: HuntTone, x: number): number {
  const pts = SHAPES[tone];
  const t = Math.min(1, Math.max(0, x));
  for (let i = 1; i < pts.length; i++) {
    if (t <= pts[i][0]) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      return y0 + (y1 - y0) * ((t - x0) / (x1 - x0));
    }
  }
  return pts[pts.length - 1][1];
}

/** La curva de un tono muestreada en `n` puntos. */
export function toneCurve(tone: HuntTone, n = SAMPLES): number[] {
  return Array.from({ length: n }, (_, i) => toneHeight(tone, i / (n - 1)));
}

/** Un punto del trazo: x de izquierda (0) a derecha (1), y de abajo (0) a arriba (1). */
export type Point = { x: number; y: number };

/**
 * El trazo en `n` alturas parejas a lo largo de su recorrido horizontal. `null` si es demasiado
 * corto (pocos puntos o poco recorrido): no cuenta como intento.
 */
export function resample(points: readonly Point[], n = SAMPLES): number[] | null {
  if (points.length < MIN_POINTS) return null;
  const xs = points.map((p) => p.x);
  const min = Math.min(...xs);
  const max = Math.max(...xs);
  if (max - min < MIN_SPAN) return null;
  const bins: number[][] = Array.from({ length: n }, () => []);
  for (const p of points) bins[Math.min(n - 1, Math.floor(((p.x - min) / (max - min)) * n))].push(p.y);
  const ys = bins.map((b) => (b.length ? b.reduce((a, c) => a + c, 0) / b.length : null));
  for (let i = 0; i < n; i++) {
    if (ys[i] !== null) continue;
    let l = i - 1;
    let r = i + 1;
    while (l >= 0 && ys[l] === null) l--;
    while (r < n && ys[r] === null) r++;
    const lv = l >= 0 ? ys[l] : null;
    const rv = r < n ? ys[r] : null;
    ys[i] = lv === null ? rv : rv === null ? lv : lv + (rv - lv) * ((i - l) / (r - l));
  }
  return ys as number[];
}

/** Error medio entre las alturas y la plantilla del tono (0 = idéntico). */
export function strokeError(ys: readonly number[], tone: HuntTone): number {
  const n = ys.length;
  return ys.reduce((sum, y, i) => sum + Math.abs(y - toneHeight(tone, i / (n - 1))), 0) / n;
}

export type Verdict = "hit" | "near" | "far";

export function verdict(error: number): Verdict {
  return error < HIT_ERROR ? "hit" : error < NEAR_ERROR ? "near" : "far";
}

/** La alternativa de tocar una silueta: acierta si es la misma; «cerca» si es un tono vecino. */
export function tapVerdict(chosen: HuntTone, expected: HuntTone): Verdict {
  return chosen === expected ? "hit" : Math.abs(chosen - expected) <= 1 ? "near" : "far";
}

// ---------- Niveles y fragmentos ----------

export type Level = 1 | 2;

function shuffle<T>(list: readonly T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Los fragmentos de una partida. Nivel 1 (con carácter): cada carácter dos veces, sin repetir
 * seguidos. Nivel 2 (solo oído): los distintos, una vez cada uno.
 */
export function sequence(items: readonly HuntItem[], level: Level, random: () => number): HuntItem[] {
  if (level === 2) return shuffle(items, random);
  for (let tries = 0; tries < 60; tries++) {
    const order = shuffle([...items, ...items], random);
    if (order.every((it, i) => i === 0 || it !== order[i - 1])) return order;
  }
  return [...items, ...items];
}

// ---------- La grabación ----------

/** 奶奶，我爱你！ — «Abuela, te quiero». Sin cambios de tono: 我爱 es 3→4 (tercer tono suelto). */
export const PHRASE = ["奶", "奶", "，", "我", "爱", "你"] as const;
export const PHRASE_PINYIN = "Nǎinai, wǒ ài nǐ";
export const PHRASE_ES = "Abuela, te quiero.";
const PHRASE_HANZI = PHRASE.filter((c) => c !== "，").length;

/** La grabación según lo recuperado: los caracteres sin oír salen como ▒. */
export function phraseView(recovered: number, total: number, complete = false): string {
  const revealed = complete ? PHRASE_HANZI : Math.floor((PHRASE_HANZI * recovered) / Math.max(1, total));
  let shown = 0;
  return PHRASE.map((c) => (c === "，" ? c : shown++ < revealed ? c : "▒")).join("");
}

// ---------- La partida ----------

export type Game = {
  order: HuntItem[];
  index: number;
  charges: number;
  /** Aciertos seguidos. Un fallo definitivo lo reinicia; un reintento gratis no. */
  streak: number;
  /** Por fragmento: true recuperado, false perdido, null sin jugar. */
  results: (boolean | null)[];
  /** 0 primer intento, 1 reintento gratis ya usado. */
  attempt: 0 | 1;
};

export function newGame(order: HuntItem[]): Game {
  return { order, index: 0, charges: CHARGES, streak: 0, results: order.map(() => null), attempt: 0 };
}

export type Step =
  | { kind: "hit"; game: Game; completedStreak: boolean; healed: boolean }
  | { kind: "retry"; game: Game }
  | { kind: "lost"; game: Game };

export function hit(g: Game): Step {
  const streak = g.streak + 1;
  const completedStreak = streak % HEAL_EVERY === 0;
  const healed = completedStreak && g.charges < CHARGES;
  const results = [...g.results];
  results[g.index] = true;
  return { kind: "hit", game: { ...g, streak, charges: healed ? g.charges + 1 : g.charges, results }, completedStreak, healed };
}

/** Un intento fallido: «cerca» y primer intento dan un reintento gratis; si no, se gasta una carga. */
export function miss(g: Game, near: boolean): Step {
  if (g.attempt === 0 && near) return { kind: "retry", game: { ...g, attempt: 1 } };
  const results = [...g.results];
  results[g.index] = false;
  return { kind: "lost", game: { ...g, streak: 0, charges: g.charges - 1, results } };
}

export const isLast = (g: Game) => g.index >= g.order.length - 1 || g.charges <= 0;
export const next = (g: Game): Game => ({ ...g, index: g.index + 1, attempt: 0 });
export const recovered = (g: Game) => g.results.filter((r) => r === true).length;
/** Se llega al final con batería: la grabación suena entera. Si no, entrecortada. */
export const isComplete = (g: Game) => g.charges > 0;

/** Revancha: primero los fragmentos perdidos, después el resto, con el mismo total. */
export function rematchOrder(g: Game): HuntItem[] {
  const lost = g.order.filter((_, i) => g.results[i] === false);
  const rest = g.order.filter((_, i) => g.results[i] !== false);
  return [...lost, ...rest];
}
