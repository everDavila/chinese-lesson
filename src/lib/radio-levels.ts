import { captured, distinct, type Game, type HuntItem, type HuntTone, type MessageWord } from "./tone-radio.ts";

// El camino de «La radio de Xiaomo»: nueve niveles de más fácil a más difícil sobre el mismo
// episodio. Lógica pura (sin servidor ni React), probable sin navegador. La maqueta que lo
// valida es el artefacto «camino de niveles»; las reglas (1 estrella abre el siguiente, sello al
// pasar los nueve) son propuestas de prueba de Ever, ajustables aquí en un solo sitio.

export const RADIO_GAME = "radio";
export const RADIO_EPISODE = "familia";
export const LEVEL_COUNT = 9;

/** Volumen de la estática: 1 leve, 2 media, 3 fuerte (ver `STATIC_GAIN` en radio-sound.ts). */
export type StaticIntensity = 1 | 2 | 3;

export type RadioLevel = {
  n: number;
  /** Se ve el carácter mientras suena (si no, solo se descubre al capturarlo). */
  showChar: boolean;
  staticIntensity: StaticIntensity;
  /** Cargas de batería: con 1 el primer fallo definitivo acaba la partida. */
  charges: number;
  /** Solo suenan los caracteres con estos tonos; sin lista, todos. */
  tones?: readonly HuntTone[];
};

export const RADIO_LEVELS: readonly RadioLevel[] = [
  { n: 1, showChar: true, staticIntensity: 1, charges: 3, tones: [1, 4] },
  { n: 2, showChar: true, staticIntensity: 1, charges: 3 },
  { n: 3, showChar: true, staticIntensity: 2, charges: 3 },
  { n: 4, showChar: false, staticIntensity: 2, charges: 3, tones: [1, 4] },
  { n: 5, showChar: false, staticIntensity: 2, charges: 3 },
  { n: 6, showChar: false, staticIntensity: 3, charges: 3 },
  { n: 7, showChar: false, staticIntensity: 2, charges: 3, tones: [2, 3] },
  { n: 8, showChar: false, staticIntensity: 2, charges: 1 },
  { n: 9, showChar: false, staticIntensity: 3, charges: 3 },
];

export const radioLevel = (n: number): RadioLevel | null => RADIO_LEVELS.find((l) => l.n === n) ?? null;

/** Los fragmentos de un nivel: los caracteres del episodio con los tonos que ese nivel trabaja. */
export function levelItems(level: RadioLevel, items: readonly HuntItem[]): HuntItem[] {
  return level.tones ? items.filter((it) => level.tones!.includes(it.tone)) : [...items];
}

/** La grabación de un nivel: solo las palabras que sus fragmentos pueden destapar. */
export function levelMessage(message: readonly MessageWord[], items: readonly HuntItem[]): MessageWord[] {
  const have = new Set(items.map((it) => it.hanzi));
  return message.filter((w) => have.has(w.fragment));
}

export type Stars = 0 | 1 | 2 | 3;

/**
 * Estrellas de una partida terminada. 3: grabación completa sin ningún fallo definitivo;
 * 2: completa, con algún fallo; 1: al menos la mitad de los caracteres; 0: menos. Los reintentos
 * gratis no cuentan como fallo.
 */
export function starsFor(game: Game): Stars {
  const total = distinct(game.order).length;
  if (total === 0) return 0;
  const got = captured(game).size;
  if (got === total) return game.results.some((r) => r === false) ? 2 : 3;
  return got * 2 >= total ? 1 : 0;
}

/** Estrellas por nivel (1 a 9); lo que falta cuenta como 0. */
export type LevelStars = ReadonlyMap<number, number>;

/** El nivel 1 siempre está abierto; los demás, con al menos 1 estrella en el anterior. */
export const isUnlocked = (n: number, stars: LevelStars): boolean => n === 1 || (stars.get(n - 1) ?? 0) >= 1;

/** Número de niveles pasados (con al menos 1 estrella). */
export const passedCount = (stars: LevelStars): number => RADIO_LEVELS.filter((l) => (stars.get(l.n) ?? 0) >= 1).length;

/** El sello de habilidad del episodio: los nueve niveles pasados. */
export const sealEarned = (stars: LevelStars): boolean => passedCount(stars) === LEVEL_COUNT;

export const totalStars = (stars: LevelStars): number => RADIO_LEVELS.reduce((sum, l) => sum + (stars.get(l.n) ?? 0), 0);

/** El nivel que toca jugar: el primero abierto sin estrellas; si no queda, el primero sin las 3. null si ya está todo. */
export function nextLevel(stars: LevelStars): number | null {
  const open = RADIO_LEVELS.find((l) => isUnlocked(l.n, stars) && (stars.get(l.n) ?? 0) === 0);
  if (open) return open.n;
  return RADIO_LEVELS.find((l) => (stars.get(l.n) ?? 0) < 3)?.n ?? null;
}
