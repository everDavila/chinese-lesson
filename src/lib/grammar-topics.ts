import { errorSentence, pointsOf, questionsOf, sentenceOf, type GrammarPoint, type Level, type OrdenaItem, type PracticeItem, type Question } from "./grammar-levels.ts";

// Entrada de Gramática (BRIEF-GRAMATICA-NIVELES.md, «Entrada por temas»): los puntos de cada nivel
// agrupados en familias, la ficha de cada tema y qué tema sigue. Lógica pura; el avance llega como
// dato (en el piloto lo guarda el navegador: components/lab/grammar-progress-store.ts).

/** `glyph` es solo la seña visual de la familia. */
export const FAMILIES = [
  { id: "preguntar", title: "Preguntar", glyph: "吗" },
  { id: "pedir", title: "Querer, pedir y suponer", glyph: "想" },
  { id: "paso", title: "Qué pasó y cómo terminó", glyph: "了" },
  { id: "cuanto", title: "Cuánto y cuántos", glyph: "都" },
  { id: "lugar", title: "Lugar y dirección", glyph: "在" },
  { id: "comparar", title: "Describir y comparar", glyph: "比" },
  { id: "personas", title: "Con quién y a quién", glyph: "给" },
  { id: "unir", title: "Unir ideas", glyph: "就" },
] as const;
export type FamilyId = (typeof FAMILIES)[number]["id"];

/** Los puntos de cada familia por nivel. Una prueba comprueba que no falte ni se repita ninguno. */
const POINTS: Record<Level, Partial<Record<FamilyId, readonly string[]>>> = {
  1: {
    preguntar: ["ma", "v-bu-v"],
    pedir: ["xiang-yao", "ba-sugerencia", "qing-buyao"],
    paso: ["le-completado", "mei"],
    cuanto: ["dou", "liangci"],
    lugar: ["zai-lugar", "liandong"],
    comparar: ["hen-adjetivo"],
  },
  2: {
    preguntar: ["haishi-pregunta"],
    pedir: ["haishi-ba", "bie", "keneng"],
    paso: ["guo", "zhe", "yijing-le", "yao-le", "shi-de", "resultado"],
    cuanto: ["shiliang", "ci"],
    lugar: ["direccion", "cong", "wang", "cunxian"],
    comparar: ["bi", "de-estado"],
    personas: ["gei", "gen", "jianyu"],
    unir: ["yi-jiu", "suiran-danshi", "yinwei-suoyi"],
  },
  3: {
    preguntar: ["fanwen", "huozhe"],
    paso: ["keneng", "resultado-2", "qilai-xiaqu", "zhe-accion", "cai-jiu", "you-zai"],
    cuanto: ["renzhi", "yidianr-ye"],
    lugar: ["quxiang-compuesto"],
    comparar: ["bi-cantidad", "meiyou-bi", "yiyang", "bi-geng", "grado", "yuelaiyue", "yue-yue", "you-you", "dui-laishuo"],
    personas: ["ba", "bei"],
    unir: ["budan-erqie", "ruguo-jiu", "zhiyao-jiu", "zhiyou-cai", "weile", "yibian", "xian-zai", "chule"],
  },
};

/** El nivel va en la clave porque un mismo id existe en dos niveles (`keneng`: 可能 en HSK 2, 听得懂 en HSK 3). */
export type TopicKey = `${Level}:${string}`;
export const topicKey = (level: Level, id: string): TopicKey => `${level}:${id}`;

/** El mismo asunto, retomado en un nivel más alto. */
const CONTINUES: Partial<Record<TopicKey, TopicKey>> = {
  "1:ma": "3:fanwen",
  "2:bi": "3:bi-cantidad",
  "2:zhe": "3:zhe-accion",
  "2:resultado": "3:resultado-2",
  "2:direccion": "3:quxiang-compuesto",
  "2:haishi-pregunta": "3:huozhe",
};

export type Topic = GrammarPoint & { key: TopicKey; level: Level; family: FamilyId };

const familyOf = (level: Level, id: string) => FAMILIES.find((f) => POINTS[level][f.id]?.includes(id))?.id;

const build = (level: Level): Topic[] =>
  pointsOf(level).map((p) => {
    const family = familyOf(level, p.id);
    if (!family) throw new Error(`Gramática: ${topicKey(level, p.id)} no tiene familia en grammar-topics.ts`);
    return { ...p, key: topicKey(level, p.id), level, family };
  });
const TOPICS: Record<Level, Topic[]> = { 1: build(1), 2: build(2), 3: build(3) };

/** Los temas del nivel, en el orden en que conviene estudiarlos (el del contenido). */
export const topicsOf = (level: Level): readonly Topic[] => TOPICS[level];
export const topicByKey = (key: string): Topic | undefined => ([1, 2, 3] as const).flatMap((l) => TOPICS[l]).find((t) => t.key === key);

/** El paso en que está el alumno, tal como queda en la dirección: `#2-bi`, `#2-bi/practica`, `#mezcla`; la lista, sin nada. */
export type Step = { topic: Topic | null; practicing: boolean };
export const stepHash = ({ topic, practicing }: Step) => (topic ? `#${topic.key.replace(":", "-")}${practicing ? "/practica" : ""}` : practicing ? "#mezcla" : "");
export function parseStep(hash: string): Step {
  if (hash === "#mezcla") return { topic: null, practicing: true };
  const [, level, id, practice] = /^#(\d)-([a-z0-9-]+?)(\/practica)?$/.exec(hash) ?? [];
  const topic = (level && topicByKey(`${level}:${id}`)) || null;
  return { topic, practicing: !!topic && !!practice };
}

/** Las familias que tienen temas en el nivel, con sus temas en el orden de la familia. */
export function familiesOf(level: Level) {
  return FAMILIES.flatMap((f) => {
    const topics = (POINTS[level][f.id] ?? []).map((id) => TOPICS[level].find((t) => t.id === id)!);
    return topics.length ? [{ ...f, topics }] : [];
  });
}

export type TopicError = { pieces: string[]; wrongAt: number; end: string; right: string; es: string; why: string };
export type TopicCard = { example: OrdenaItem; error: TopicError; continues?: Topic; questions: Question[] };

/** Una práctica de tema con menos ejercicios que esto se siente a medias. */
const MIN_PRACTICE = 8;

/**
 * La ficha de un tema: un ejemplo, el error típico y los ejercicios. El ejemplo y el error salen de
 * los propios ejercicios; esos dos no se practican después (se acaban de leer), salvo que queden muy pocos.
 */
export function topicCard(topic: Topic): TopicCard {
  const all = questionsOf(topic.level, { point: topic.id });
  const items = all.map((q) => q.item);
  const ofType = <T extends PracticeItem["type"]>(type: T) => items.filter((i): i is Extract<PracticeItem, { type: T }> => i.type === type);
  const orders = ofType("ordena");
  const example = orders[1] ?? orders[0];
  const [mistake] = ofType("error");
  const [choice] = ofType("elige");
  const error: TopicError = mistake
    ? { ...errorSentence(mistake), end: mistake.end, right: sentenceOf(mistake), es: mistake.es, why: mistake.error.why }
    : { pieces: choice.pieces.map((p, i) => (i === choice.gap ? choice.wrong.piece : p)), wrongAt: choice.gap, end: choice.end, right: sentenceOf(choice), es: choice.es, why: choice.wrong.why };
  const shown = new Set([example.id, (mistake ?? choice).id]);
  const rest = all.filter((q) => !shown.has(q.item.id));
  const next = CONTINUES[topic.key];
  return { example, error, continues: next && topicByKey(next), questions: rest.length >= MIN_PRACTICE ? rest : all };
}

/** Lo último que salió en cada tema: aciertos y total. */
export type Progress = Readonly<Record<string, readonly [right: number, total: number]>>;

/** El primer tema sin practicar del nivel; con todos practicados, el que peor salió, para repasar. */
export function nextTopic(level: Level, progress: Progress): { topic: Topic; review: boolean } {
  const fresh = TOPICS[level].find((t) => !progress[t.key]);
  if (fresh) return { topic: fresh, review: false };
  const rate = (t: Topic) => progress[t.key][0] / progress[t.key][1];
  return { topic: TOPICS[level].reduce((worst, t) => (rate(t) < rate(worst) ? t : worst)), review: true };
}

export type Saved = { level: Level; progress: Progress };
export const EMPTY_SAVED: Saved = { level: 1, progress: {} };

/** Lee lo guardado sin fiarse: lo que no tenga la forma esperada, o sea de un tema que ya no existe, se ignora. */
export function parseSaved(text: string | null): Saved {
  let data: unknown;
  try {
    data = JSON.parse(text ?? "null");
  } catch {
    return EMPTY_SAVED;
  }
  if (!data || typeof data !== "object") return EMPTY_SAVED;
  const { level, progress } = data as { level?: unknown; progress?: unknown };
  const entries = Object.entries(progress && typeof progress === "object" ? progress : {}).filter(
    (e): e is [string, [number, number]] =>
      !!topicByKey(e[0]) && Array.isArray(e[1]) && e[1].length === 2 && e[1].every(Number.isInteger) && e[1][1] > 0 && e[1][0] >= 0 && e[1][0] <= e[1][1],
  );
  return { level: level === 2 || level === 3 ? level : 1, progress: Object.fromEntries(entries) };
}
