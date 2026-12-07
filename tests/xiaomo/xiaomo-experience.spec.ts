import { expect, test, type Page } from "@playwright/test";

// Xiaomo Lab · sección Experience (pack v0.9), con el componente real en Chromium.
//   PLAYWRIGHT_PORT=3030 npm run test:xiaomo
// Las reglas finas (frecuencia, prioridad, cooldown) están en tests/unit/xiaomo-experience.test.ts;
// aquí se comprueba que el laboratorio las muestra bien y que lo que se pinta y se descarga es lo correcto.

const SECTION = "[aria-labelledby=xiaomo-exp]";
const STAGE = `${SECTION} [data-xiaomo-experience]`;
const EVENTS = [
  "welcome.first", "home.return", "practice.start", "practice.hint", "practice.rating.unknown", "practice.rating.hard",
  "practice.rating.good", "practice.rating.easy", "practice.correct", "practice.incorrect", "word.culture", "practice.complete",
  "achievement.milestone", "empty.student", "empty.teacher", "loading.long", "error.recoverable",
];

async function open(page: Page, path = "/es/lab/xiaomo") {
  const requests: string[] = [];
  const errors: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(path, { waitUntil: "networkidle" });
  await page.locator(SECTION).scrollIntoViewIfNeeded();
  return { requests, errors };
}
const ev = (page: Page, id: string) => page.locator(`${SECTION} button[data-event="${id}"]`);
const stage = (page: Page) => page.locator(STAGE);
const control = (page: Page, name: string) => page.locator(`${SECTION} [data-control="${name}"]`);
const tick = (page: Page, ms: number) => page.locator(`${SECTION} [data-tick="${ms}"]`).click();
const heavyRequests = (r: string[]) => r.filter((u) => /\/motion\/webp\/(ink-reassemble|ink-transform|organic-idle)\.webp/.test(u));

test.describe("Xiaomo Lab · Experience", () => {
  test("los 17 comportamientos existen y cada uno se muestra con el componente real", async ({ page }) => {
    const { errors } = await open(page);
    await expect(page.locator(`${SECTION} button[data-event]`)).toHaveCount(17);
    await control(page, "motion").selectOption("reduce"); // solo se comprueba qué se muestra, no el movimiento
    for (const id of EVENTS) {
      await page.getByRole("button", { name: "Sesión nueva" }).click();
      await control(page, "role").selectOption(id === "empty.teacher" ? "teacher" : "student");
      await ev(page, id).click();
      await expect(stage(page), id).toHaveAttribute("data-event", id);
      await expect(stage(page).locator(".xiaomo-root img"), id).toHaveCount(1);
      await expect(stage(page).locator("[data-message]"), id).not.toBeEmpty();
      await expect(stage(page).locator("[data-phrase] [lang=zh-Hans]"), id).toContainText(/\p{Script=Han}/u);
    }
    expect(errors).toEqual([]);
  });

  test("mensajes en español, inglés y chino, con lang y pinyin según la preferencia", async ({ page }) => {
    await open(page);
    await ev(page, "practice.complete").click();
    const msg = stage(page).locator("[data-message]");
    await expect(msg).toHaveText("¡Terminaste esta práctica!");
    await expect(msg).toHaveAttribute("lang", "es");
    await control(page, "lang").selectOption("en");
    await expect(msg).toHaveText("You finished this practice!");
    await expect(msg).toHaveAttribute("lang", "en");
    await control(page, "lang").selectOption("zh");
    await expect(msg).toHaveText("太棒了！你完成了这次练习！");
    await expect(msg).toHaveAttribute("lang", "zh-Hans");
    const phrase = stage(page).locator("[data-phrase]");
    await expect(phrase).toContainText("Tài bàng le!");
    await page.getByLabel("Mostrar pinyin").uncheck();
    await expect(phrase).not.toContainText("Tài bàng le!");
    await expect(phrase).toContainText("太棒了！");
    // La cuadrícula de mensajes cubre los 17 en el idioma elegido, sin claves sin traducir.
    const all = await page.locator(`${SECTION} [data-messages] li span:nth-child(2)`).allTextContents();
    expect(all).toHaveLength(17);
    for (const m of all) expect(m).not.toMatch(/XiaomoExperience|^[a-z]+\.[a-z.]+$/);
  });

  test("cuatro valoraciones: autoevaluación, sin «correcto» ni «incorrecto»", async ({ page }) => {
    await open(page);
    await expect(page.locator(`${SECTION} [data-rating-note]`)).toContainText("no dice «correcto» ni «incorrecto»");
    const expected = [["No la sé", "unknown"], ["Me costó", "hard"], ["Bien", "good"], ["Fácil", "easy"]];
    for (const [label, key] of expected) {
      await page.getByRole("button", { name: "Sesión nueva" }).click();
      await page.getByRole("group", { name: /Autovaloración/ }).getByRole("button", { name: label, exact: true }).click();
      await expect(stage(page)).toHaveAttribute("data-event", `practice.rating.${key}`);
      await expect(stage(page).locator("[data-message]")).not.toHaveText(/correct|incorrect|error/i);
      await expect(stage(page)).toHaveAttribute("data-animation", "none");
    }
  });

  test("frecuencia, cooldown con reloj controlado y prioridad", async ({ page }) => {
    await open(page);
    const log = page.locator(`${SECTION} [data-log]`);
    await ev(page, "practice.correct").click();
    await expect(stage(page)).toHaveAttribute("data-animation", "jump");
    await page.getByRole("button", { name: "Tarjeta nueva" }).click();
    await tick(page, 5000);
    await ev(page, "practice.correct").click();
    await expect(stage(page)).toHaveAttribute("data-animation", "none");
    await expect(log).toContainText("cooldown de 15 s");
    await page.getByRole("button", { name: "Tarjeta nueva" }).click();
    await tick(page, 15000);
    await ev(page, "practice.correct").click();
    await expect(stage(page)).toHaveAttribute("data-animation", "jump");
    // Misma tarjeta, tras retirarla: ya se mostró.
    await page.getByRole("button", { name: "Retirar a Xiaomo" }).click();
    await ev(page, "practice.correct").click();
    await expect(log).toContainText("ya se mostró (frecuencia)");
    await expect(stage(page)).toHaveAttribute("data-xiaomo-experience", "empty");
    // Prioridad: un error recuperable reemplaza a la celebración; lo de menor prioridad no.
    await ev(page, "practice.complete").click();
    await ev(page, "home.return").click();
    await expect(stage(page)).toHaveAttribute("data-event", "practice.complete");
    await expect(log).toContainText("otra de mayor prioridad está visible");
    await ev(page, "error.recoverable").click();
    await expect(stage(page)).toHaveAttribute("data-event", "error.recoverable");
    await expect(log).toContainText("reemplaza a practice.complete");
  });

  test("sin persistencia por cuenta, «una vez por cuenta» se limita a la sesión y lo dice", async ({ page }) => {
    await open(page);
    await control(page, "persist").uncheck();
    await ev(page, "welcome.first").click();
    await expect(page.locator(`${SECTION} [data-log]`)).toContainText("sin persistencia");
    await page.getByRole("button", { name: "Sesión nueva" }).click();
    await ev(page, "welcome.first").click();
    await expect(stage(page)).toHaveAttribute("data-event", "welcome.first");
  });

  test("movimiento reducido: sin animación y sin descargar WebP animados", async ({ page }) => {
    const { requests } = await open(page);
    await control(page, "motion").selectOption("reduce");
    await control(page, "achConfirmed").check();
    for (const id of ["welcome.first", "practice.complete", "achievement.milestone"]) {
      await ev(page, id).click();
      await expect(stage(page)).toHaveAttribute("data-animation", "none");
      await expect(stage(page).locator(".xiaomo-image")).not.toHaveAttribute("data-motion", /.+/);
    }
    expect(requests.filter((u) => /\/motion\/webp\//.test(u))).toEqual([]);
  });

  test("animación pesada: ni precarga ni descarga sin logro confirmado; con logro, solo esa", async ({ page }) => {
    const { requests } = await open(page);
    await control(page, "motion").selectOption("no-preference");
    await ev(page, "achievement.milestone").click();
    await expect(stage(page)).toHaveAttribute("data-animation", "none");
    await expect(stage(page)).toHaveAttribute("data-heavy", "false");
    expect(heavyRequests(requests)).toEqual([]);
    // Ahorro de datos: aunque el logro esté confirmado.
    await page.getByRole("button", { name: "Logro nuevo" }).click();
    await control(page, "achConfirmed").check();
    await control(page, "saveData").check();
    await ev(page, "achievement.milestone").click();
    await expect(stage(page)).toHaveAttribute("data-animation", "none");
    expect(heavyRequests(requests)).toEqual([]);
    // Condiciones cumplidas: se descarga exactamente la del logro.
    await control(page, "saveData").uncheck();
    await page.getByRole("button", { name: "Logro nuevo" }).click();
    await tick(page, 15000);
    await ev(page, "achievement.milestone").click();
    await expect(stage(page)).toHaveAttribute("data-animation", "ink-reassemble");
    await expect(stage(page)).toHaveAttribute("data-heavy", "true");
    await expect.poll(() => heavyRequests(requests).length).toBeGreaterThan(0);
    expect(new Set(heavyRequests(requests).map((u) => u.split("/").pop()))).toEqual(new Set(["ink-reassemble.webp"]));
  });

  test("contextos sin mascota: presentación, audio y trazos", async ({ page }) => {
    await open(page);
    for (const [value, label] of [["presentation", "Presentación"], ["audio", "Audio"], ["strokes", "Trazos"]]) {
      await control(page, "blocked").selectOption(value);
      for (const id of ["practice.complete", "error.recoverable", "practice.start"]) {
        await ev(page, id).click();
        await expect(stage(page), `${value}/${id}`).toHaveAttribute("data-xiaomo-experience", "empty");
        await expect(stage(page).locator(".xiaomo-root")).toHaveCount(0);
        await expect(stage(page).locator("[data-empty]")).toContainText("contexto sin mascota");
      }
      void label;
    }
    await control(page, "blocked").selectOption("none");
    await ev(page, "practice.complete").click();
    await expect(stage(page).locator(".xiaomo-root")).toHaveCount(1);
  });

  test("carga: nada antes de 800 ms, animada, y estática a los 5 s", async ({ page }) => {
    await open(page);
    await control(page, "motion").selectOption("no-preference");
    await page.locator(`${SECTION} [data-load="500"]`).click();
    await expect(stage(page)).toHaveAttribute("data-xiaomo-experience", "empty");
    await page.locator(`${SECTION} [data-load="900"]`).click();
    await expect(stage(page)).toHaveAttribute("data-animation", "loading");
    await page.locator(`${SECTION} [data-load="6000"]`).click();
    await expect(stage(page)).toHaveAttribute("data-animation", "none");
    await expect(stage(page)).toHaveAttribute("data-event", "loading.long");
    await expect(stage(page).locator("[data-message]")).toHaveText("Preparando el contenido…");
  });

  test("una mascota máxima, espacio reservado y sin desborde ni saltos de layout", async ({ page }, info) => {
    await open(page);
    await control(page, "motion").selectOption("reduce");
    const box = async () => (await stage(page).boundingBox())!;
    const before = await box();
    await ev(page, "practice.complete").click();
    const big = await box();
    await ev(page, "error.recoverable").click();
    expect(await page.locator(`${SECTION} .xiaomo-root`).count()).toBe(1);
    const small = await box();
    expect(big.height, "el contenedor no cambia de alto al pasar de 192 a 64 px").toBe(small.height);
    expect(before.height).toBe(big.height);
    for (const width of [320, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${width}px`).toBeLessThanOrEqual(0);
    }
    await info.attach("experience", { body: await page.screenshot({ fullPage: false }), contentType: "image/png" });
  });

  test("accesibilidad: imagen decorativa, un solo estado anunciado y teclado", async ({ page }) => {
    await open(page);
    await ev(page, "practice.complete").click();
    await expect(stage(page).locator("img")).toHaveAttribute("alt", "");
    await expect(stage(page).locator("[role=status]")).toHaveCount(1);
    await page.getByRole("button", { name: "Retirar a Xiaomo" }).click();
    await ev(page, "practice.start").focus();
    await expect(ev(page, "practice.start")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(stage(page)).toHaveAttribute("data-event", "practice.start");
    await expect(page.locator(`${SECTION} h2#xiaomo-exp`)).toBeVisible();
  });

  test("tema oscuro: el halo lo pone el CSS del componente, no un activo distinto", async ({ page }) => {
    await open(page);
    await page.emulateMedia({ colorScheme: "dark" });
    await ev(page, "practice.complete").click();
    const src = () => page.locator(`${STAGE} img`).evaluate((e) => (e as HTMLImageElement).currentSrc);
    await expect.poll(src).toMatch(/\/mascot\/xiaomo\//);
    expect(await src()).not.toMatch(/dark/);
  });
});
