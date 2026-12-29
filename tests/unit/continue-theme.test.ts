import assert from "node:assert/strict";
import { test } from "node:test";
import { continueTheme, startThemeHref } from "../../src/lib/practice-pick.ts";

const t = (id: string, words: number, mastered: number, inProgress: number, lastAt: string | null) => ({ id, words, mastered, inProgress, lastAt });

test("sigue el tema empezado con actividad más reciente", () => {
  const themes = [t("a", 10, 2, 1, "2026-12-01T10:00:00Z"), t("b", 10, 0, 3, "2026-12-05T10:00:00Z"), t("c", 10, 0, 0, null)];
  assert.equal(continueTheme(themes)?.id, "b");
});

test("ignora los completos y los sin empezar", () => {
  assert.equal(continueTheme([t("a", 5, 5, 0, "2026-12-05T10:00:00Z"), t("c", 10, 0, 0, null)]), null);
  assert.equal(continueTheme([]), null);
});

test("un tema completo no gana aunque sea el más reciente", () => {
  const themes = [t("a", 5, 5, 0, "2026-12-09T10:00:00Z"), t("b", 10, 1, 0, "2026-12-01T10:00:00Z")];
  assert.equal(continueTheme(themes)?.id, "b");
});

test("el enlace abre Estudiar con 20 palabras", () => {
  assert.equal(startThemeHref("abc"), "/estudiante?fuente=tema-abc&n=20&ejercicio=estudiar");
});
