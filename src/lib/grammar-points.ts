// Puntos de gramática que la memoria de respuestas sabe nombrar. Los del piloto de Gramática (HSK 1)
// llevan su mismo id, para que un fallo allí y otro en «Corregir mi chino» sumen al mismo punto; el
// resto son errores típicos de hispanohablantes hasta HSK 3 que aún no tienen ejercicio propio.
export const GRAMMAR_POINTS = {
  "xiang-yao": "想 / 要 + verbo: querer hacer algo",
  "hen-adjetivo": "很 + adjetivo: el adjetivo no lleva 是",
  dou: "都: todos, los dos",
  "zai-lugar": "在 + lugar + verbo",
  mei: "没 (有): lo que no pasó",
  "le-completado": "verbo + 了: acción completada",
  ma: "… 吗？: pregunta de sí o no",
  "v-bu-v": "verbo + 不 + verbo: ¿sí o no?",
  "ba-sugerencia": "… 吧: sugerencia o suposición",
  liangci: "número + palabra de medida + sustantivo",
  liandong: "去 / 来 + lugar + verbo: ir a hacer algo",
  "qing-buyao": "请 / 不要: pedir y prohibir",
  "orden-tiempo": "Cuándo va antes del verbo",
  bi: "A 比 B + adjetivo: comparar",
  "ba-objeto": "把 + objeto + verbo + resultado",
  "de-grado": "verbo + 得 + cómo",
  guo: "verbo + 过: haberlo hecho alguna vez",
  "de-posesivo": "的: de quién o cómo es",
  "he-gen": "和 / 跟 + persona + verbo",
  "shi-de": "是 … 的: cuándo, dónde o cómo pasó",
} as const;
export type GrammarPointId = keyof typeof GRAMMAR_POINTS;

/** Los que se practican en Gramática. */
export const PRACTICABLE_POINTS: ReadonlySet<string> = new Set(["xiang-yao", "hen-adjetivo", "dou", "zai-lugar", "mei", "le-completado", "ma", "v-bu-v", "ba-sugerencia", "liangci", "liandong", "qing-buyao"]);

/** Lo que tiene que estar escrito para que un punto venga al caso. La IA a veces pone el que más se parece. */
const EVIDENCE: Partial<Record<GrammarPointId, RegExp>> = {
  "xiang-yao": /想|要/, "hen-adjetivo": /很/, dou: /都/, "zai-lugar": /在/, mei: /没/, "le-completado": /了/, ma: /吗/, "v-bu-v": /(.)[不没]\1/,
  "ba-sugerencia": /吧/, liandong: /去|来/, "qing-buyao": /请|不要|别/, bi: /比/, "ba-objeto": /把/, "de-grado": /得/, guo: /过/,
  "de-posesivo": /的/, "he-gen": /和|跟/, "shi-de": /的/,
};
/** `text`: la frase del alumno y la corregida juntas (el error puede ser justo lo que falta o lo que sobra). */
export const pointApplies = (id: GrammarPointId, text: string) => EVIDENCE[id]?.test(text) ?? true;

export const isGrammarPoint = (id: unknown): id is GrammarPointId => typeof id === "string" && Object.hasOwn(GRAMMAR_POINTS, id);
