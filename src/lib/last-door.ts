// Juego «La última puerta» (piloto en /lab/la-ultima-puerta; brief en BRIEF-LA-ULTIMA-PUERTA.md).
// Una tablilla con un carácter sube hacia el molde de la puerta; el alumno lo dice en voz alta.
// Si encaja, gira una llave; si falla, se raja y vuelve al final del mazo; si falla rajada, se
// rompe. Seis llaves abren la puerta; tres rotas la dejan cerrada. Lógica pura, probable sin
// navegador: los relojes, el micrófono y los sonidos viven en la interfaz.
import { passes, type Assessment, type HeardMatch, type Recognition, type SpeakItem } from "./speaking-check.ts";

export type Word = SpeakItem;

// Contenido del piloto, escrito a mano como SPEAK_ITEMS (el hueco de contenido del brief, punto 4,
// sigue abierto): las palabras de «Dilo en chino» más dos largas, para ver 3 y 4 caracteres.
// Todas tienen audio de Xiaoxiao. Significado: la acepción corta que cabe grabada en la puerta.
// Fuera 水 (2026-12-12): con el audio de Xiaoxiao, Azure oye siempre 谁 (shuí), que el juego toma
// por «solo falló el tono»; en avanzado rajaría una pronunciación correcta. El brief manda
// descartar lo que Azure no reconoce de forma estable.
export const LAST_DOOR_WORDS: readonly Word[] = [
  { hanzi: "买", pinyin: "mǎi", meaning: "comprar" },
  { hanzi: "卖", pinyin: "mài", meaning: "vender" },
  { hanzi: "四", pinyin: "sì", meaning: "cuatro" },
  { hanzi: "十", pinyin: "shí", meaning: "diez" },
  { hanzi: "书", pinyin: "shū", meaning: "libro" },
  { hanzi: "茶", pinyin: "chá", meaning: "té" },
  { hanzi: "谢谢", pinyin: "xièxie", meaning: "gracias" },
  { hanzi: "老师", pinyin: "lǎoshī", meaning: "profesor, profesora" },
  { hanzi: "朋友", pinyin: "péngyou", meaning: "amigo, amiga" },
  { hanzi: "图书馆", pinyin: "túshūguǎn", meaning: "biblioteca" },
  { hanzi: "不好意思", pinyin: "bù hǎoyìsi", meaning: "disculpa; me da pena" },
];

export const DECK_SIZE = 8;
export const KEYS_TO_OPEN = 6;
export const MAX_BROKEN = DECK_SIZE - KEYS_TO_OPEN + 1;
export const WILDCARDS = 1;
/** Tiempo para EMPEZAR a hablar. Ever lo calibra con voz real (el panel del piloto lo cambia). */
export const START_LIMIT_MS = 5000;
/** Umbral de la evaluación con referencia para conceder la «lectura dudosa». */
export const DOUBTFUL_THRESHOLD = 75;

export type ToneMode = "principiante" | "intermedio" | "avanzado";

export const TONE_MODES: readonly { id: ToneMode; label: string; description: string }[] = [
  { id: "principiante", label: "Principiante", description: "Si falla solo el tono, encaja raspando y te lo marca." },
  { id: "intermedio", label: "Intermedio", description: "Si falla solo el tono, encaja, pero no cuenta para la ronda perfecta." },
  { id: "avanzado", label: "Avanzado", description: "Si falla el tono, la tablilla se raja como en cualquier error." },
];

// ── Clasificar lo que devolvió Azure ──────────────────────────────────────────────────

/**
 * fit: encaja · casi: solo falló el tono y el modo lo deja pasar · wrong: se raja (o se rompe) ·
 * doubtful: repetir sin rajar · trusted: segunda vez que la referencia aprueba lo que el libre no
 * entendió: encaja («Azure dudó») · noise: Azure no oyó voz (no cuenta).
 */
export type Attempt = "fit" | "casi" | "trusted" | "wrong" | "doubtful" | "noise";

export type AzureReading = { recognition: Recognition; match: HeardMatch | null; assessment: Assessment };

/** Todas las sílabas de la evaluación con referencia pasan el umbral (si Azure las trae). */
function syllablesPass(a: Assessment, threshold: number): boolean {
  if (!passes(a, threshold) || a.status !== "ok") return false;
  return a.words.filter((w) => w.errorType !== "Insertion").every((w) => w.syllables.every((s) => s.accuracy >= threshold));
}

/**
 * Decide el reconocimiento libre comparado por pinyin (`matchHeard`). Si Azure oyó OTRA sílaba (no
 * solo otro tono), o lo escribió en otro idioma («My» por 卖), pero la evaluación con referencia
 * aprobó todas las sílabas: la primera vez es lectura dudosa (repetir sin rajar); la segunda, encaja
 * («trusted»). Medido el 2026-12-12 con la voz de Xiaoxiao: la referencia sí separa sílabas y tonos
 * (是 contra 四: 40; 买 contra 卖: 38; bien dichas, 96-98), mientras que el libre tira a la palabra
 * más frecuente (四→是). Dos aprobados seguidos pesan más que lo que escribió el libre.
 */
export function classifyAttempt(r: AzureReading, mode: ToneMode, doubtfulUsed: boolean, expected?: string, threshold = DOUBTFUL_THRESHOLD): Attempt {
  if (r.recognition.status !== "ok" || !r.match) return "noise";
  if (r.match.ok) return "fit";
  const passed = syllablesPass(r.assessment, threshold);
  const why = expected ? unusableHearing(r.recognition.heard, expected) : null;
  // Muletillas y otras voces no son respuesta; otro idioma sí, si la referencia lo aprueba.
  if (why && !(why === "foreign" && passed)) return "noise";
  if (!why && r.match.toneOnly) return mode === "avanzado" ? "wrong" : "casi";
  if (passed) return doubtfulUsed ? "trusted" : "doubtful";
  return "wrong";
}

// ── Lo que no es una respuesta ────────────────────────────────────────────────────────
// Medido en el log de producción (2026-12-12, voz de Ever): Azure devolvía «啊», «呃», «嗯», «哎»
// (un «eh…» o ruido), «My», «She» (no oyó chino) y frases largas que se colaron del ambiente
// («都是我们», «Vendriyala pallavara»). Ninguna es una palabra equivocada: no deben rajar.

/** Muletillas e interjecciones: ninguna está en el banco de palabras del juego. */
export const FILLERS = "啊呃嗯哎哦唉噢呀额欸诶嘛呢吧哈嘿喂";

/** Quita muletillas y puntuación: «茶啊。» se compara como «茶». */
export function stripFillers(heard: string): string {
  return [...heard].filter((c) => /\p{Script=Han}/u.test(c) && !FILLERS.includes(c)).join("");
}

/**
 * Lo que se compara con la palabra: sin muletillas y, si la palabra entera está dentro de lo oído,
 * solo la palabra. «卖了» (log de producción) es 卖 dicho con algo detrás: encaja.
 */
export function heardForGame(heard: string, expected: string): string {
  const han = stripFillers(heard);
  return han.includes(expected) ? expected : han;
}

export type Unusable = "filler" | "foreign" | "crowded";

/** Por qué lo oído no sirve como respuesta (null si sirve): solo muletillas, otro idioma, o más caracteres que la palabra (se coló otra voz). */
export function unusableHearing(heard: string, expected: string): Unusable | null {
  const han = stripFillers(heard);
  if (!han) return /\p{Script=Han}/u.test(heard) || !/\p{L}/u.test(heard) ? "filler" : "foreign";
  if (/[A-Za-z]{2,}/.test(heard) || han.length > [...expected].length) return "crowded";
  return null;
}

// ── Partida ───────────────────────────────────────────────────────────────────────────

export type TabletStatus = "whole" | "cracked" | "broken";

export type Scores = { accuracy: number; fluency: number; completeness: number };

export type TurnResult = {
  hanzi: string;
  kind: "fit" | "casi" | "crack" | "break";
  /** Encajó al volver rajada. */
  returning?: boolean;
  timeout?: boolean;
  wildcard?: boolean;
  scores?: Scores;
  heard?: string;
};

export type Game = {
  mode: ToneMode;
  /** La tablilla actual es deck[0]; lo fallado se pone al final. */
  deck: Word[];
  status: Record<string, TabletStatus>;
  keys: number;
  broken: number;
  wildcards: number;
  perfect: boolean;
  doorOpen: boolean;
  results: TurnResult[];
};

export function newGame(words: readonly Word[], mode: ToneMode): Game {
  return {
    mode,
    deck: [...words],
    status: Object.fromEntries(words.map((w) => [w.hanzi, "whole" as TabletStatus])),
    keys: 0,
    broken: 0,
    wildcards: WILDCARDS,
    perfect: true,
    doorOpen: false,
    results: [],
  };
}

export const currentWord = (g: Game): Word | undefined => g.deck[0];
export const isCracked = (g: Game, w: Word | undefined) => !!w && g.status[w.hanzi] === "cracked";

export function spendWildcard(g: Game): Game {
  return g.wildcards > 0 ? { ...g, wildcards: g.wildcards - 1 } : g;
}

/** Encaja (o encaja raspando). `opened`: esta tablilla dio la sexta llave. */
export function succeed(g: Game, o: { casi: boolean; wildcard?: boolean; scores?: Scores; heard?: string }): { game: Game; opened: boolean; returning: boolean } {
  const w = currentWord(g);
  if (!w) return { game: g, opened: false, returning: false };
  const returning = isCracked(g, w);
  const keys = g.doorOpen ? g.keys : g.keys + 1;
  const opened = !g.doorOpen && keys >= KEYS_TO_OPEN;
  const perfect = g.perfect && !o.wildcard && !returning && (!o.casi || g.mode === "principiante");
  const result: TurnResult = { hanzi: w.hanzi, kind: o.casi ? "casi" : "fit", returning, wildcard: o.wildcard, scores: o.scores, heard: o.heard };
  return {
    game: { ...g, deck: g.deck.slice(1), keys, perfect, doorOpen: g.doorOpen || opened, results: [...g.results, result] },
    opened,
    returning,
  };
}

/** Falla (otra palabra, «casi» en avanzado o se acabó el tiempo): se raja, o se rompe si ya lo estaba. */
export function fail(g: Game, o: { timeout?: boolean; wildcard?: boolean; heard?: string }): { game: Game; broke: boolean } {
  const w = currentWord(g);
  if (!w) return { game: g, broke: false };
  const broke = isCracked(g, w);
  const result: TurnResult = { hanzi: w.hanzi, kind: broke ? "break" : "crack", timeout: o.timeout, wildcard: o.wildcard, heard: o.heard };
  return {
    game: {
      ...g,
      deck: broke ? g.deck.slice(1) : [...g.deck.slice(1), w],
      status: { ...g.status, [w.hanzi]: broke ? "broken" : "cracked" },
      broken: g.broken + (broke ? 1 : 0),
      perfect: false,
      results: [...g.results, result],
    },
    broke,
  };
}

/** Qué viene tras mostrar un resultado. `winShown`: ya se vio la pantalla de la puerta abierta. */
export function nextStep(g: Game, winShown: boolean): "tablet" | "win" | "lose" | "summary" {
  if (g.doorOpen && !winShown) return "win";
  if (g.doorOpen && !g.perfect) return "summary";
  if (!g.doorOpen && g.keys + g.deck.length < KEYS_TO_OPEN) return "lose";
  if (g.deck.length === 0) return g.doorOpen ? "summary" : "lose";
  return "tablet";
}

/** Abrió la puerta y además resolvió las 8 sin grietas, sin comodín y sin «casi» que no cuente. */
export const perfectRound = (g: Game) => g.doorOpen && g.perfect && g.deck.length === 0;

// ── Resumen ───────────────────────────────────────────────────────────────────────────

export type WordRow = {
  word: Word;
  /** ✓ a la primera · ✓ rajada al volver · ≈ solo el tono · ✕ se rompió · sin jugar. */
  outcome: "first" | "returned" | "casi" | "broken" | "cracked" | "unplayed";
  wildcard: boolean;
  scores?: Scores;
  heard: string[];
};

export function summarize(g: Game, words: readonly Word[]) {
  const rows: WordRow[] = words.map((word) => {
    const evs = g.results.filter((r) => r.hanzi === word.hanzi);
    const win = evs.find((r) => r.kind === "fit" || r.kind === "casi");
    const outcome: WordRow["outcome"] = evs.some((r) => r.kind === "break")
      ? "broken"
      : win
        ? win.returning
          ? "returned"
          : win.kind === "casi"
            ? "casi"
            : "first"
        : evs.length
          ? "cracked"
          : "unplayed";
    return { word, outcome, wildcard: evs.some((r) => r.wildcard), scores: win?.scores, heard: evs.map((r) => r.heard).filter((h): h is string => !!h) };
  });
  const played = rows.filter((r) => r.outcome !== "unplayed");
  // Mejor palabra: una que encajó, la de mayor precisión. Nunca solo por %.
  const fitted = played.filter((r) => r.outcome === "first" || r.outcome === "returned" || r.outcome === "casi");
  const best = [...fitted].sort((a, b) => (b.scores?.accuracy ?? -1) - (a.scores?.accuracy ?? -1))[0];
  const toImprove =
    played.find((r) => r.outcome === "broken") ??
    played.find((r) => r.outcome === "cracked" || r.outcome === "returned") ??
    [...fitted].filter((r) => r !== best && r.scores).sort((a, b) => a.scores!.accuracy - b.scores!.accuracy)[0];
  return { rows: played, best, toImprove };
}

/** Revancha: primero las rotas, luego las rajadas, y se completa con el resto hasta 8. */
export function revengeDeck(g: Game, pool: readonly Word[], size = DECK_SIZE, shuffle: (w: Word[]) => Word[] = (x) => x): Word[] {
  const inGame = pool.filter((w) => w.hanzi in g.status);
  const broken = inGame.filter((w) => g.status[w.hanzi] === "broken");
  const cracked = inGame.filter((w) => g.status[w.hanzi] === "cracked" || g.results.some((r) => r.hanzi === w.hanzi && r.kind === "crack"));
  const hard = [...broken, ...cracked.filter((w) => !broken.includes(w))];
  const rest = shuffle(pool.filter((w) => !hard.includes(w)));
  return [...hard, ...rest].slice(0, size);
}

/** Mazo nuevo: `size` palabras al azar del banco. */
export function dealDeck(pool: readonly Word[], size = DECK_SIZE, shuffle: (w: Word[]) => Word[]): Word[] {
  return shuffle([...pool]).slice(0, size);
}

/** Medidas de la tablilla según la longitud (brief, «Palabras largas»). */
export function tabletMetrics(w: Word) {
  const n = [...w.hanzi].length;
  const width = [62, 62, 96, 128, 150][Math.min(n, 4)];
  return { width, hanziPx: n >= 4 ? 30 : 34, pinyinPx: w.pinyin.replace(/\s/g, "").length > 9 ? 20 : 24 };
}
