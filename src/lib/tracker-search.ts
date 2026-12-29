// Búsqueda del rastreador: por hanzi, pinyin o significado, sin exigir tildes ni tonos
// («bai» encuentra bǎi, «cafe» encuentra café) ni espacios en el pinyin («dianhua» = diànhuà).
// En el significado cuenta el comienzo de una palabra («tele» encuentra teléfono).

/** Minúsculas, sin diacríticos (ü cuenta como u) y sin espacios ni apóstrofos. */
export function foldText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\s'’·]/g, "");
}

type Searchable = { hanzi: string; pinyin: string; meaningEs: string; meaningEn: string };

/** ¿La palabra coincide con lo buscado? Vacío: todas. */
export function matchesQuery(w: Searchable, query: string): boolean {
  const q = query.trim();
  if (!q) return true;
  if (w.hanzi.includes(q)) return true;
  const f = foldText(q);
  if (!f) return true;
  // En el pinyin, en cualquier parte (es corto y sin espacios); en el significado, solo al
  // comienzo de una palabra: si no, «dian» encontraría «estudiante».
  return foldText(w.pinyin).includes(f) || startsAWord(w.meaningEs, f) || startsAWord(w.meaningEn, f);
}

/** ¿Alguna palabra del texto (o un tramo de palabras seguidas) empieza por `f`? */
function startsAWord(text: string, f: string): boolean {
  const words = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9ñ]+/).filter(Boolean);
  return words.some((_, i) => words.slice(i).join("").startsWith(f));
}
