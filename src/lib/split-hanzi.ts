/** Parte un texto mezclado para poner los hanzi con su letra y su idioma. */
export function splitHanzi(text: string): { text: string; zh: boolean }[] {
  return (text.match(/\p{Script=Han}[\p{Script=Han}，。！？、；：…]*|[^\p{Script=Han}]+/gu) ?? []).map((t) => ({ text: t, zh: /^\p{Script=Han}/u.test(t) }));
}
