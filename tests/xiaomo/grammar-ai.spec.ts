import { expect, test, type Page } from "@playwright/test";

// Gramática de Practicar con la revisión de la IA SIMULADA (src/components/lab/grammar-game-bench.tsx):
// sin sesión, sin DeepSeek y sin base. Cuatro consignas fijas (想 ×2, 很 ×2). Comprueba los estados
// «Revisando», los veredictos (título en el panel, detalle bajo el papel), el «¿No estás de acuerdo?», que si la IA no responde
// sigue con el mensaje de siempre y que la tanda no crece (10 son 10).
const URL = "/es/lab/xiaomo/pilot?p=gramatica-ia";
test.use({ viewport: { width: 390, height: 844 } });

const field = (page: Page) => page.getByLabel("Tu frase en chino");
const panel = (page: Page) => page.getByRole("status");

async function answer(page: Page, text: string) {
  await field(page).fill(text);
  await page.getByRole("button", { name: "Comprobar" }).click();
}

test("veredictos de la IA en Gramática de Practicar", async ({ page }) => {
  await page.goto(URL, { waitUntil: "networkidle" });
  await expect(page.getByText("1 / 4")).toBeVisible();
  await expect(page.getByText(/la revisa una IA externa/)).toBeVisible();

  // 1) Otra forma correcta, con el patrón: verde. Se puede marcar para el equipo.
  await answer(page, "我很想去中国");
  await expect(page.getByText("Revisando tu frase")).toBeVisible();
  await expect(panel(page)).toContainText("¡Bien! Otra forma correcta.");
  const main = page.getByRole("main");
  await expect(main).toContainText("Revisada con IA · puede equivocarse");
  await expect(main).toContainText("Wǒ xiǎng qù Zhōngguó.");
  await main.getByRole("button", { name: "¿No estás de acuerdo?" }).click();
  await expect(main).toContainText("Gracias: la revisaremos.");
  await panel(page).getByRole("button", { name: "Siguiente" }).click();

  // 2) Correcta pero sin el patrón (falta 想): ámbar, cuenta como acierto.
  await expect(page.getByText("2 / 4")).toBeVisible();
  await answer(page, "我要吃米饭");
  await expect(panel(page)).toContainText("Bien dicho, pero usa 想.");
  await expect(main).toContainText("我想吃米饭");
  await expect(page.locator(".hoja-fix, .hoja-cell[data-state=wrong]")).toHaveCount(0);
  await panel(page).getByRole("button", { name: "Siguiente" }).click();

  // 3) La IA no responde: sigue con el mensaje de siempre, sin bloquear.
  await expect(page.getByText("3 / 4")).toBeVisible();
  await answer(page, "我的老师很好吗");
  await expect(panel(page)).toContainText("Puede estar bien");
  await expect(main).toContainText("No pude revisarla con IA ahora.");
  await panel(page).getByRole("button", { name: "Siguiente" }).click();

  // 4) Coincide con la base: no llama a la IA.
  await expect(page.getByText("4 / 4")).toBeVisible();
  await answer(page, "这个苹果很大。");
  await expect(panel(page)).toContainText("¡Bien!");
  await expect(main).not.toContainText("Revisada con IA");
  await panel(page).getByRole("button", { name: "Terminar" }).click();

  await expect(page.getByRole("heading", { name: "¡Práctica completada!" })).toBeVisible();
  await expect(page.getByText("3 de 4 bien", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sin confirmar · 1" })).toBeVisible();
  await expect(main).toContainText("Escribiste 我的老师很好吗");
  await expect(page.getByRole("button", { name: /^Reforzar/ })).toHaveCount(0);
});

test("sin sesión y sin IA simulada no se ofrece la revisión con IA", async ({ page }) => {
  await page.goto("/es/lab/xiaomo/pilot?p=gramatica", { waitUntil: "networkidle" });
  await expect(field(page)).toBeVisible();
  await expect(page.getByText(/la revisa una IA externa/)).toHaveCount(0);
});

test("la corrección va sobre la frase: lo que sobra, lo que falta y lo que cambia de sitio", async ({ page }) => {
  await page.goto(URL, { waitUntil: "networkidle" });
  // La IA simulada da por mala 去想: sobra ahí y va antes.
  await answer(page, "我去想中国");
  await expect(panel(page)).toContainText("想 va en otro sitio");
  await expect(page.locator(".hoja-cell[data-state=wrong]")).toHaveText(["想"]);
  await expect(page.locator(".hoja-fix")).toHaveText(["想"]);
  await panel(page).getByRole("button", { name: "Siguiente" }).click();
  await page.getByRole("button", { name: "No sé" }).click();
  await panel(page).getByRole("button", { name: "Siguiente" }).click();
  // Error típico escrito: lo decide el código. La regla no sale antes de responder.
  await expect(page.getByText(/el adjetivo no lleva/)).toHaveCount(0);
  await answer(page, "我的老师是很好");
  await expect(panel(page)).toContainText("Sobra 是");
  await expect(page.locator(".hoja-cell[data-state=wrong]")).toHaveText(["是"]);
});
