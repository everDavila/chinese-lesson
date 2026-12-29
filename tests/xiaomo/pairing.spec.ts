import { expect, test, type Page } from "@playwright/test";
import { rowMeaning } from "../../src/lib/pairing.ts";
import { BENCH_PAIRS } from "../../src/lib/xiaomo-bench-sample.ts";

// Emparejar de punta a punta en el banco de pruebas (20 palabras fijas, sin sesión: no guarda nada).
const URL = "/es/lab/xiaomo/pilot?p=parejas20&fuente=x&n=20";
const meaningOf = new Map(BENCH_PAIRS.map(([hanzi, , es]) => [hanzi, rowMeaning(es).main]));
test.use({ viewport: { width: 390, height: 844 } });

const left = (page: Page) => page.locator("main button.par-zh:enabled");
const right = (page: Page) => page.locator("main button.par-es:enabled");
const skip = (page: Page) => page.getByRole("button", { name: /^(Siguiente|Terminar)$/ });
const title = (page: Page) => page.getByRole("heading", { name: "¡Práctica completada!" });

async function open(page: Page) {
  await page.goto(URL);
  // El icono de desarrollo de Next tapa «Anterior» y «Siguiente» de la ficha; en producción no existe.
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await expect(left(page)).toHaveCount(5);
  // Un toque antes de hidratar se pierde: se espera a que la ficha responda.
  await expect(async () => {
    await left(page).first().click();
    await expect(left(page).first()).toHaveAttribute("aria-pressed", "true", { timeout: 300 });
  }).toPass();
  await left(page).first().click();
}

/** Empareja la primera libre; antes, si toca, falla o pide pista. */
async function matchOne(page: Page, fail: string[] = [], hint: string[] = []) {
  const word = (await left(page).first().locator("b").innerText()).trim();
  await left(page).first().click();
  if (hint.includes(word)) await page.getByRole("button", { name: "Pista" }).click();
  if (fail.includes(word)) {
    const texts = (await right(page).locator("b").allInnerTexts()).map((t) => t.trim());
    await right(page).nth(texts[0] === meaningOf.get(word) ? 1 : 0).click();
    await expect(page.locator(".par-note")).toContainText(`${word} no es «`);
  }
  await right(page).filter({ has: page.getByText(meaningOf.get(word)!, { exact: true }) }).click();
}

async function playRounds(page: Page, sizes: number[], fail: string[] = [], hint: string[] = []) {
  for (const [i, size] of sizes.entries()) {
    await expect(page.locator(`header[aria-label="Ronda ${i + 1} de ${sizes.length}"]`)).toBeVisible();
    await expect(left(page)).toHaveCount(size);
    for (let n = 0; n < size; n++) await matchOne(page, fail, hint);
    await skip(page).click();
  }
}

test("la ronda resuelta espera a «Siguiente» y dice qué sobraba", async ({ page }) => {
  await open(page);
  for (let n = 0; n < 5; n++) await matchOne(page);
  await expect(page.locator("main button.par-zh:disabled")).toHaveCount(5);
  await expect(page.locator("li[data-spare] .par-zh b")).toHaveText(/\p{Script=Han}/u);
  await expect(page.getByText("Ronda completa")).toBeVisible();
  await expect(skip(page)).toBeFocused();
  // Antes pasaba sola en segundo y medio.
  await page.waitForTimeout(2000);
  await expect(page.locator('header[aria-label="Ronda 1 de 4"]')).toBeVisible();
  await skip(page).click();
  await expect(page.locator('header[aria-label="Ronda 2 de 4"]')).toBeFocused();
  await expect(page.getByText("5 / 20")).toBeVisible();
  await expect(left(page)).toHaveCount(5);
});

test("sin errores: 20 de 20 y «20 palabras más» como única acción principal", async ({ page }) => {
  await open(page);
  await playRounds(page, [5, 5, 5, 5]);
  await expect(title(page)).toBeFocused();
  await expect(page.getByText("20 de 20 a la primera")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Reforzar \d/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "20 palabras más" })).toBeInViewport();
});

test("fallos y pista van a «Reforzar»; reforzar repite solo lo pendiente", async ({ page }) => {
  await open(page);
  await playRounds(page, [5, 5, 5, 5], ["要", "这"], ["好"]);
  await expect(page.getByText("17 de 20 a la primera")).toBeVisible();
  await expect(page.locator("main li").filter({ hasText: "Reforzar" })).toHaveCount(3);
  await expect(page.locator("main li").first()).toContainText("要");
  // Como secundario lleva el color de texto normal, no el del botón lleno (salía invisible).
  const color = (el: Element) => getComputedStyle(el).color;
  expect(await page.getByRole("link", { name: "20 palabras más" }).evaluate(color)).toBe(await title(page).evaluate(color));
  await page.getByRole("button", { name: "Reforzar 3 palabras" }).click();

  await playRounds(page, [3], ["这"]);
  await expect(page.getByText("Recuperaste 2 de 3 al reforzar.")).toBeVisible();
  await expect(page.getByText("17 de 20 a la primera")).toBeVisible();
  await page.getByRole("button", { name: "Reforzar 1 palabra" }).click();

  // Una sola: se completa a tres pares, y fallar una de relleno no la suma a los errores.
  const filler = (await left(page).locator("b").allInnerTexts()).map((t) => t.trim()).filter((w) => w !== "这");
  await playRounds(page, [3], filler);
  await expect(page.getByText("Recuperaste 3 de 3 al reforzar.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Reforzar \d/ })).toHaveCount(0);
});

test("tocar una palabra del resultado abre su ficha en contexto, sin salir de la lista", async ({ page }) => {
  await open(page);
  await playRounds(page, [5, 5, 5, 5], ["要"]);
  await expect(title(page)).toBeVisible();
  const sheet = page.getByRole("dialog");
  const row = page.locator("main li button").filter({ hasText: "朋友" });
  await row.click();
  await expect(sheet.getByRole("region", { name: "Frase en contexto" })).toContainText("他是我的朋友。");
  await sheet.getByRole("button", { name: "Cerrar la ficha" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(row).toBeFocused();

  // Se recorre en el orden de la lista: primero la que hay que reforzar. Sin oración, no hay hueco vacío.
  await page.locator("main li button").first().click();
  await expect(sheet.getByText("1 de 20")).toBeVisible();
  await expect(sheet.getByText("要", { exact: true }).last()).toBeVisible();
  await expect(sheet.getByRole("region", { name: "Frase en contexto" })).toHaveCount(0);
  await sheet.getByRole("button", { name: "Anterior" }).click({ force: true });
  await expect(sheet.getByText("1 de 20")).toBeVisible();
  await sheet.getByRole("button", { name: "Siguiente" }).click();
  await expect(sheet.getByText("2 de 20")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(page.getByText("19 de 20 a la primera")).toBeVisible();
  await expect(page.getByRole("button", { name: "Reforzar 1 palabra" })).toBeVisible();
});

test("en pantallas anchas el resultado va a la izquierda, la hoja a la derecha y los botones en una fila", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await open(page);
  await playRounds(page, [5, 5, 5, 5], ["要", "这"]);
  await expect(title(page)).toBeFocused();
  const top = async (l: ReturnType<Page["locator"]>) => Math.round((await l.boundingBox())!.y);
  const rows = page.locator("main li button");
  // Las que hay que reforzar van primero, una por renglón, y la hoja empieza a la derecha del resumen.
  await expect(rows.nth(0)).toContainText("Reforzar");
  await expect(rows.nth(1)).toContainText("Reforzar");
  expect(await top(rows.nth(1))).toBeGreaterThan(await top(rows.nth(0)));
  const head = (await title(page).boundingBox())!;
  expect((await rows.nth(0).boundingBox())!.x).toBeGreaterThan(head.x + head.width);
  // En la misma fila y centrados: el principal mide 48 px y el otro, 44.
  expect(Math.abs((await top(page.getByRole("button", { name: "Reforzar 2 palabras" }))) - (await top(page.getByRole("link", { name: "20 palabras más" }))))).toBeLessThanOrEqual(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});
