import { expect, test, type Page } from "@playwright/test";

// Gramática de Practicar con la revisión de la IA SIMULADA (src/components/lab/grammar-game-bench.tsx):
// sin sesión, sin DeepSeek y sin base. Cuatro consignas fijas (想 ×2, 很 ×2). Comprueba los estados
// «Revisando», los veredictos dentro del panel, el «¿No estás de acuerdo?», que si la IA no responde
// sigue con el mensaje de siempre y que la tanda no crece (10 son 10).
const URL = "/es/lab/xiaomo/pilot?p=gramatica-ia";
test.use({ viewport: { width: 390, height: 844 } });

const field = (page: Page) => page.getByLabel("Tu frase en chino");
const panel = (page: Page) => page.getByRole("status");

async function answer(page: Page, text: string) {
  await field(page).fill(text);
  await page.getByRole("button", { name: "Comprobar" }).click();
}

test("veredictos de la IA dentro del panel de Practicar", async ({ page }) => {
  await page.goto(URL, { waitUntil: "networkidle" });
  await expect(page.getByText("1 / 4")).toBeVisible();
  await expect(page.getByText(/la revisa una IA externa/)).toBeVisible();

  // 1) Otra forma correcta, con el patrón: verde. Se puede marcar para el equipo.
  await answer(page, "我很想去中国");
  await expect(page.getByText("Revisando tu frase")).toBeVisible();
  await expect(panel(page)).toContainText("¡Bien! Otra forma correcta.");
  await expect(panel(page)).toContainText("Revisada con IA · puede equivocarse");
  await expect(panel(page)).toContainText("Otras formas");
  await panel(page).getByRole("button", { name: "¿No estás de acuerdo?" }).click();
  await expect(panel(page)).toContainText("Gracias: la revisaremos.");
  await panel(page).getByRole("button", { name: "Siguiente" }).click();

  // 2) Correcta pero sin el patrón (falta 想): ámbar, cuenta como acierto.
  await expect(page.getByText("2 / 4")).toBeVisible();
  await answer(page, "我要吃米饭");
  await expect(panel(page)).toContainText("Bien dicho, pero usa 想.");
  await expect(panel(page)).toContainText("Más cerca de lo que escribiste:");
  await panel(page).getByRole("button", { name: "Siguiente" }).click();

  // 3) La IA no responde: sigue con el mensaje de siempre, sin bloquear.
  await expect(page.getByText("3 / 4")).toBeVisible();
  await answer(page, "我的老师很好吗");
  await expect(panel(page)).toContainText("Usa la estructura");
  await expect(panel(page)).toContainText("No pude revisarla con IA ahora.");
  await panel(page).getByRole("button", { name: "Siguiente" }).click();

  // 4) Coincide con la base: no llama a la IA.
  await expect(page.getByText("4 / 4")).toBeVisible();
  await answer(page, "这个苹果很大。");
  await expect(panel(page)).toContainText("¡Bien!");
  await expect(panel(page)).not.toContainText("Revisada con IA");
  await panel(page).getByRole("button", { name: "Terminar" }).click();

  await expect(page.getByRole("heading", { name: "¡Práctica completada!" })).toBeVisible();
  await expect(page.getByText("3 de 4 bien, 1 usan la estructura.")).toBeVisible();
});

test("sin sesión y sin IA simulada no se ofrece la revisión con IA", async ({ page }) => {
  await page.goto("/es/lab/xiaomo/pilot?p=gramatica", { waitUntil: "networkidle" });
  await expect(field(page)).toBeVisible();
  await expect(page.getByText(/la revisa una IA externa/)).toHaveCount(0);
});
