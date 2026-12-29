// Piloto «Dilo en chino» (/lab/hablar): se muestra una tarjeta (hanzi o significado en
// español), el alumno la dice en voz alta y Azure evalúa la pronunciación contra el texto
// esperado. Dos intentos sin pistas; si falla los dos (o toca «No sé»), se revela la respuesta
// con su audio y la tarjeta vuelve en la ronda siguiente. Lógica pura, probable sin navegador.
//
// Lo que el piloto quiere medir: si Azure distingue los tonos en zh-CN (por eso hay
// monosílabos que solo se diferencian por el tono) y cuántos segundos de audio gasta cada
// intento.
//
// Primera medición (2026-12-12, con audios de Xiaoxiao): la evaluación CON texto de
// referencia apenas castiga el tono (卖 dicho contra 买 sacó 74, más que el 买 correcto; 睡
// contra 水, igual que 水), porque la referencia sesga lo que «oye». El reconocimiento LIBRE sí
// escribe 卖, 十, 树, 睡. Por eso el acierto por defecto compara el pinyin de lo reconocido
// libremente con el esperado (`matchHeard`), y la evaluación con referencia queda como dato
// (y como método alternativo, con umbral sin calibrar).
import { splitPinyin, toneless, toneOf } from "./pinyin.ts";

export type SpeakItem = {
  hanzi: string;
  pinyin: string;
  /** Significado en español neutro, para el modo «del español al chino». */
  meaning: string;
};

// Monosílabos con tonos que se confunden (买/卖, 四/十) y palabras de dos sílabas con tono
// neutro: si Azure aprueba 买 dicho como «mài», no sirve para corregir tonos.
export const SPEAK_ITEMS: readonly SpeakItem[] = [
  { hanzi: "买", pinyin: "mǎi", meaning: "comprar" },
  { hanzi: "卖", pinyin: "mài", meaning: "vender" },
  { hanzi: "四", pinyin: "sì", meaning: "cuatro" },
  { hanzi: "十", pinyin: "shí", meaning: "diez" },
  { hanzi: "书", pinyin: "shū", meaning: "libro" },
  { hanzi: "茶", pinyin: "chá", meaning: "té" },
  { hanzi: "水", pinyin: "shuǐ", meaning: "agua" },
  { hanzi: "谢谢", pinyin: "xièxie", meaning: "gracias" },
  { hanzi: "老师", pinyin: "lǎoshī", meaning: "profesor, profesora" },
  { hanzi: "朋友", pinyin: "péngyou", meaning: "amigo, amiga" },
];

export const MAX_ATTEMPTS = 2;
/** Umbral inicial (0–100) de precisión mínima por palabra. Sin calibrar: se ajusta en el panel. */
export const DEFAULT_THRESHOLD = 75;
/** Tope de grabación: corta el micrófono abierto, que también se factura. */
export const MAX_RECORD_MS = 5000;

// ── Resultado de Azure ────────────────────────────────────────────────────────────────

export type Phoneme = { phoneme: string; accuracy: number };
export type Syllable = { syllable: string; accuracy: number };
export type WordScore = {
  word: string;
  accuracy: number;
  /** «None», «Omission», «Insertion», «Mispronunciation»… tal como lo manda Azure. */
  errorType: string;
  syllables: Syllable[];
  phonemes: Phoneme[];
};
export type Assessment =
  | { status: "silence" }
  | { status: "error"; detail: string }
  | {
      status: "ok";
      /** Lo que Azure cree que se dijo. */
      heard: string;
      pron: number;
      accuracy: number;
      fluency: number;
      completeness: number;
      words: WordScore[];
    };

type Raw = Record<string, unknown>;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const arr = (v: unknown): Raw[] => (Array.isArray(v) ? (v.filter((x) => x && typeof x === "object") as Raw[]) : []);
// La API corta trae los puntajes sueltos o dentro de PronunciationAssessment, según la versión.
const pa = (o: Raw): Raw => (o.PronunciationAssessment && typeof o.PronunciationAssessment === "object" ? (o.PronunciationAssessment as Raw) : o);

/** Traduce la respuesta de la API corta de Azure (format=detailed) a algo estable. */
export function parseAssessment(json: unknown): Assessment {
  if (!json || typeof json !== "object") return { status: "error", detail: "Respuesta vacía" };
  const r = json as Raw;
  const status = str(r.RecognitionStatus);
  if (status === "NoMatch" || status === "InitialSilenceTimeout" || status === "BabbleTimeout") return { status: "silence" };
  if (status !== "Success") return { status: "error", detail: status || "Sin estado" };
  const best = arr(r.NBest)[0];
  if (!best) return { status: "silence" };
  const s = pa(best);
  const words = arr(best.Words).map((w) => {
    const ws = pa(w);
    return {
      word: str(w.Word),
      accuracy: num(ws.AccuracyScore),
      errorType: str(ws.ErrorType) || "None",
      syllables: arr(w.Syllables).map((y) => ({ syllable: str(y.Syllable), accuracy: num(pa(y).AccuracyScore) })),
      phonemes: arr(w.Phonemes).map((p) => ({ phoneme: str(p.Phoneme), accuracy: num(pa(p).AccuracyScore) })),
    };
  });
  return {
    status: "ok",
    heard: str(best.Display) || str(r.DisplayText),
    pron: num(s.PronScore),
    accuracy: num(s.AccuracyScore),
    fluency: num(s.FluencyScore),
    completeness: num(s.CompletenessScore),
    words,
  };
}

/** ¿Cuenta como acierto? Todas las palabras esperadas dichas, sin error marcado y sobre el umbral. */
export function passes(a: Assessment, threshold: number): boolean {
  if (a.status !== "ok") return false;
  const expected = a.words.filter((w) => w.errorType !== "Insertion");
  if (expected.length === 0) return false;
  return expected.every((w) => w.errorType === "None" && w.accuracy >= threshold);
}

// ── Reconocimiento libre: ¿lo que oyó Azure se lee como lo esperado? ──────────────────

export type Recognition = { status: "silence" } | { status: "error"; detail: string } | { status: "ok"; heard: string };

/** Respuesta de la API corta sin evaluación de pronunciación (format=detailed o simple). */
export function parseRecognition(json: unknown): Recognition {
  if (!json || typeof json !== "object") return { status: "error", detail: "Respuesta vacía" };
  const r = json as Raw;
  const status = str(r.RecognitionStatus);
  if (status === "NoMatch" || status === "InitialSilenceTimeout" || status === "BabbleTimeout") return { status: "silence" };
  if (status !== "Success") return { status: "error", detail: status || "Sin estado" };
  const heard = str(arr(r.NBest)[0]?.Display) || str(r.DisplayText);
  return heard.replace(/[\p{P}\s]/gu, "") ? { status: "ok", heard } : { status: "silence" };
}

export type HeardMatch = {
  ok: boolean;
  /** Las sílabas se oyeron bien y solo falló algún tono: «casi». */
  toneOnly: boolean;
  /** Solo los caracteres chinos de lo oído. */
  chars: string[];
  /** Lecturas posibles de cada carácter oído (las del diccionario). */
  readings: string[][];
};

const key = (syllable: string) => ({ base: toneless(syllable), tone: toneOf(syllable) });

/**
 * Acierto si lo oído tiene tantos caracteres como sílabas lo esperado y cada uno admite la
 * sílaba esperada con su tono (los homófonos valen: 事 por 是). Una sílaba esperada en tono
 * neutro acepta cualquier tono de la misma base (谢谢 → «xiè xiè»).
 */
export function matchHeard(heard: string, item: Pick<SpeakItem, "hanzi" | "pinyin">, readingsOf: (ch: string) => readonly string[]): HeardMatch {
  const chars = heard.match(/\p{Script=Han}/gu) ?? [];
  const readings = chars.map((c) => [...readingsOf(c)]);
  if (chars.join("") === item.hanzi) return { ok: true, toneOnly: false, chars, readings };
  const expected = splitPinyin(item.pinyin).map(key);
  const fits = (withTone: boolean) =>
    chars.length === expected.length &&
    expected.every((e, i) =>
      readings[i].some((r) => {
        const k = key(r);
        return k.base === e.base && (!withTone || e.tone === 5 || k.tone === e.tone);
      }),
    );
  const ok = fits(true);
  return { ok, toneOnly: !ok && fits(false), chars, readings };
}

// ── Sesión: rondas, intentos y tarjetas falladas ──────────────────────────────────────

export type Session = {
  round: number;
  queue: SpeakItem[];
  index: number;
  /** Intentos ya gastados en la tarjeta actual (el silencio no cuenta). */
  attempts: number;
  /** Tarjetas que vuelven en la ronda siguiente. */
  failed: SpeakItem[];
  /** Acertadas, con la ronda en que salieron. */
  passed: { item: SpeakItem; round: number }[];
  done: boolean;
};

export function newSession(items: readonly SpeakItem[]): Session {
  return { round: 1, queue: [...items], index: 0, attempts: 0, failed: [], passed: [], done: items.length === 0 };
}

export const current = (s: Session): SpeakItem | undefined => (s.done ? undefined : s.queue[s.index]);

export type Outcome = "pass" | "retry" | "reveal";

/** Registra un intento evaluado. «retry»: queda otro intento; «reveal»: se muestra la respuesta. */
export function attempt(s: Session, ok: boolean): { session: Session; outcome: Outcome } {
  const item = current(s);
  if (!item) return { session: s, outcome: "reveal" };
  if (ok) return { session: { ...s, attempts: s.attempts + 1, passed: [...s.passed, { item, round: s.round }] }, outcome: "pass" };
  const attempts = s.attempts + 1;
  if (attempts < MAX_ATTEMPTS) return { session: { ...s, attempts }, outcome: "retry" };
  return { session: { ...s, attempts, failed: [...s.failed, item] }, outcome: "reveal" };
}

/** «No sé»: se revela sin gastar intentos y la tarjeta vuelve en la ronda siguiente. */
export function giveUp(s: Session): Session {
  const item = current(s);
  return item ? { ...s, failed: [...s.failed, item] } : s;
}

/** Pasa a la tarjeta siguiente; al acabar la ronda, empieza otra con las falladas. */
export function advance(s: Session, shuffle: (items: SpeakItem[]) => SpeakItem[] = (x) => x): Session {
  if (s.done) return s;
  if (s.index + 1 < s.queue.length) return { ...s, index: s.index + 1, attempts: 0 };
  if (s.failed.length === 0) return { ...s, attempts: 0, done: true };
  return { ...s, round: s.round + 1, queue: shuffle(s.failed), index: 0, attempts: 0, failed: [] };
}

// ── Audio: WAV PCM 16 kHz mono, lo que pide la API corta de Azure ─────────────────────

export const SAMPLE_RATE = 16000;

/** Baja la frecuencia promediando (suficiente para voz) y recorta a [-1, 1]. */
export function downsample(input: Float32Array, fromRate: number, toRate = SAMPLE_RATE): Float32Array {
  if (fromRate === toRate) return input;
  const ratio = fromRate / toRate;
  const out = new Float32Array(Math.floor(input.length / ratio));
  for (let i = 0; i < out.length; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = start; j < end; j++) sum += input[j];
    out[i] = end > start ? sum / (end - start) : 0;
  }
  return out;
}

export function encodeWav(samples: Float32Array, rate = SAMPLE_RATE): Uint8Array {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buffer);
  const text = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  text(0, "RIFF");
  v.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  text(36, "data");
  v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const x = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
  }
  return new Uint8Array(buffer);
}

/** ¿Hay voz? Energía RMS por ventanas de 20 ms: si ninguna pasa el umbral, ni se manda a Azure. */
export function hasVoice(samples: Float32Array, rate = SAMPLE_RATE, minRms = 0.02): boolean {
  const win = Math.max(1, Math.floor(rate * 0.02));
  for (let i = 0; i + win <= samples.length; i += win) {
    let sum = 0;
    for (let j = i; j < i + win; j++) sum += samples[j] * samples[j];
    if (Math.sqrt(sum / win) >= minRms) return true;
  }
  return false;
}

/**
 * Recorta el silencio de los bordes y deja `leadS` antes y `tailS` después de la voz.
 * Medido el 2026-12-12 (audios de Xiaoxiao, 10 palabras × 6 márgenes): con palabras sueltas
 * cortas, el reconocimiento libre de Azure devuelve VACÍO según el silencio exacto que las
 * rodea; es determinista (el mismo audio da lo mismo siempre) pero no hay un margen que sirva
 * para todas (朋友 falla con 0,5/1 s, 买 y 卖 con 0,1/0,3 s). Cada palabra sí funcionó con al
 * menos dos de 0,05/0,2, 0,2/0,5 y 0,3/0,8: por eso el cliente recorta ajustado y el servidor
 * reintenta con más silencio (`SILENCE_RETRIES`, `padWav`) si la respuesta viene vacía.
 * El umbral es relativo al pico, para no comerse una sílaba en tono neutro (más suave), con
 * un mínimo para no confundir ruido de fondo con voz.
 */
export function trimSilence(samples: Float32Array, rate = SAMPLE_RATE, leadS = 0.05, tailS = 0.2): Float32Array {
  const win = Math.max(1, Math.floor(rate * 0.02));
  const rms: number[] = [];
  for (let i = 0; i < samples.length; i += win) {
    let sum = 0;
    const end = Math.min(samples.length, i + win);
    for (let j = i; j < end; j++) sum += samples[j] * samples[j];
    rms.push(Math.sqrt(sum / (end - i)));
  }
  const peak = Math.max(0, ...rms);
  const threshold = Math.max(0.005, peak * 0.05);
  const first = rms.findIndex((r) => r >= threshold);
  if (first < 0) return samples;
  let last = rms.length - 1;
  while (last > first && rms[last] < threshold) last--;
  const start = Math.max(0, first * win - Math.floor(leadS * rate));
  const end = Math.min(samples.length, (last + 1) * win + Math.floor(tailS * rate));
  return samples.slice(start, end);
}

/** Silencio que el servidor AÑADE en cada intento (sobre el recorte de 0,05/0,2): 0,05/0,2 → 0,2/0,5 → 0,3/0,8. */
export const SILENCE_RETRIES: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.15, 0.3],
  [0.25, 0.6],
];

/** Añade silencio antes y después de un WAV PCM 16 bits mono (cabecera de 44 bytes). */
export function padWav(wav: Uint8Array, leadS: number, tailS: number, rate = SAMPLE_RATE): Uint8Array {
  if (leadS <= 0 && tailS <= 0) return wav;
  const lead = Math.round(leadS * rate) * 2;
  const tail = Math.round(tailS * rate) * 2;
  const data = wav.subarray(44);
  const out = new Uint8Array(44 + lead + data.length + tail);
  out.set(wav.subarray(0, 44), 0);
  out.set(data, 44 + lead);
  const v = new DataView(out.buffer);
  v.setUint32(4, 36 + lead + data.length + tail, true);
  v.setUint32(40, lead + data.length + tail, true);
  return out;
}
