import assert from "node:assert/strict";
import { test } from "node:test";
import { findEnglish, findHanzi, findMeaning, findPinyin, findTranslation, type Span } from "../../src/lib/sentence-highlight.ts";

const cut = (text: string, span: Span | null) => (span ? text.slice(span.start, span.end) : null);

test("findHanzi: la palabra dentro de la frase", () => {
  assert.equal(cut("我喜欢喝茶。", findHanzi("我喜欢喝茶。", "茶")), "茶");
  assert.equal(cut("我喜欢喝茶。", findHanzi("我喜欢喝茶。", "喜欢")), "喜欢");
  assert.equal(findHanzi("我喜欢喝茶。", "水"), null);
});

test("findPinyin: sin importar espacios ni mayúsculas, en borde de palabra", () => {
  const s = "wǒ xǐhuan hē chá.";
  assert.equal(cut(s, findPinyin(s, "chá")), "chá");
  assert.equal(cut(s, findPinyin(s, "xǐ huan")), "xǐhuan");
  assert.equal(cut("Chá hěn hǎo.", findPinyin("Chá hěn hǎo.", "chá")), "Chá");
  // «hē» no se marca dentro de otra palabra («hēi»).
  assert.equal(findPinyin("tā hēi.", "hē"), null);
  // Parte de una palabra escrita junta: mejor no marcar.
  assert.equal(findPinyin(s, "huan"), null);
});

test("findPinyin: si los tonos no coinciden (sandhi), prueba sin tonos", () => {
  const s = "wǒ yí ge rén.";
  assert.equal(cut(s, findPinyin(s, "yī")), "yí");
});

test("findMeaning: una acepción del significado, como palabra entera", () => {
  assert.equal(cut("Me gusta beber té.", findMeaning("Me gusta beber té.", "té")), "té");
  assert.equal(cut("Quiero beber agua.", findMeaning("Quiero beber agua.", "beber; tomar")), "beber");
  assert.equal(cut("Me gusta el té.", findMeaning("Me gusta el té.", "té (bebida)")), "té");
  assert.equal(cut("El Té está frío.", findMeaning("El Té está frío.", "te")), "Té");
  // Parte de otra palabra: no se marca.
  assert.equal(findMeaning("Es un amigote.", "amigo"), null);
});

test("findMeaning: mismo hanzi, otra forma de la palabra", () => {
  assert.equal(cut("Bebo agua.", findMeaning("Bebo agua.", "beber")), "Bebo");
  assert.equal(cut("Ayer bebió té.", findMeaning("Ayer bebió té.", "beber; tomar")), "bebió");
  assert.equal(cut("Son mis amigos.", findMeaning("Son mis amigos.", "amigo")), "amigos");
  assert.equal(cut("Ella es alta.", findMeaning("Ella es alta.", "alto")), "alta");
  assert.equal(cut("Estamos comiendo.", findMeaning("Estamos comiendo.", "comer")), "comiendo");
  // La forma exacta gana a otra forma que aparezca antes.
  assert.equal(cut("Bebo y quiero beber.", findMeaning("Bebo y quiero beber.", "beber")), "beber");
  // Irregulares: no se marcan (mejor nada que mal).
  assert.equal(findMeaning("Mañana voy.", "ir"), null);
});

test("findMeaning: «está» no es «esta», ni «él» es «el»", () => {
  assert.equal(findMeaning("Está mal.", "este; esta; esto"), null);
  assert.equal(cut("Quiero esta.", findMeaning("Quiero esta.", "este; esta; esto")), "esta");
  assert.equal(cut("No es él.", findMeaning("No es él.", "él")), "él");
});

test("findEnglish: sin «to» ni artículo, y otras formas de la palabra", () => {
  assert.equal(cut("I want to buy it.", findEnglish("I want to buy it.", "to buy; to purchase")), "buy");
  assert.equal(cut("The child is running.", findEnglish("The child is running.", "to run")), "running");
  assert.equal(cut("We like movies.", findEnglish("We like movies.", "movie")), "movies");
  assert.equal(cut("She danced.", findEnglish("She danced.", "to dance")), "danced");
  assert.equal(cut("Yes, I am.", findEnglish("Yes, I am.", "I; me")), "I");
  assert.equal(findEnglish("He came in.", "car"), null);
});

test("findTranslation: manda lo marcado a mano; si la frase cambió, la regla", () => {
  const s = { es: "Me alegro por ti.", en: "I'm happy for you.", mark: { es: "por", en: "for" } };
  assert.equal(cut(s.es, findTranslation(s, "para; por el bien de")), "por");
  assert.equal(cut(s.en, findTranslation(s, "for", "en")), "for");
  assert.equal(cut("Es para ti.", findTranslation({ ...s, es: "Es para ti." }, "para")), "para");
  assert.equal(findTranslation({ es: "Es para ti.", mark: { es: "" } }, "para"), null);
});
