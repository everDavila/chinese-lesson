import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";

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
  if (!path.includes("/pilot")) await page.locator(SECTION).scrollIntoViewIfNeeded();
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
    expect(await page.locator(`${STAGE} .xiaomo-root`).count()).toBe(1);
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

  test("incorrecto sin pistas ni reintentos, y no sale sin resultado objetivo", async ({ page }) => {
    await open(page);
    await ev(page, "practice.incorrect").click();
    await expect(stage(page).locator("[data-message]")).toHaveText("No era esa. Mira la respuesta y sigue.");
    await page.getByRole("button", { name: "Retirar a Xiaomo" }).click();
    await control(page, "objective").uncheck();
    for (const id of ["practice.correct", "practice.incorrect"]) {
      await ev(page, id).click();
      await expect(stage(page)).toHaveAttribute("data-xiaomo-experience", "empty");
      await expect(stage(page).locator("[data-empty]")).toContainText("no es objetivo");
    }
    await page.getByRole("group", { name: /Autovaloración/ }).getByRole("button", { name: "Bien", exact: true }).click();
    await expect(stage(page)).toHaveAttribute("data-event", "practice.rating.good");
  });

  test("pestaña oculta: se congela el movimiento y se reanuda al volver", async ({ page }) => {
    await open(page);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await control(page, "motion").selectOption("no-preference");
    await page.locator(`${SECTION} [data-load="900"]`).click();
    const root = stage(page).locator(".xiaomo-root");
    await expect(root).toHaveAttribute("data-xiaomo-state", "playing");
    const hide = (hidden: boolean) => page.evaluate((h) => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => h });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
    await hide(true);
    await expect(root).toHaveAttribute("data-xiaomo-state", "paused");
    await hide(false);
    await expect(root).toHaveAttribute("data-xiaomo-state", "playing");
  });

  test("zoom al 200 % (640 px) y 400 % (320 px): sin desborde y con los controles a la vista", async ({ page }) => {
    await open(page);
    for (const width of [640, 320]) {
      await page.setViewportSize({ width, height: 400 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${width}px`).toBeLessThanOrEqual(0);
      const outside = await page.locator(`${SECTION} button[data-event]`).evaluateAll((els, w) => els.filter((e) => e.getBoundingClientRect().right > w + 1).length, width);
      expect(outside, `${width}px: botones fuera de pantalla`).toBe(0);
    }
    await ev(page, "practice.complete").scrollIntoViewIfNeeded();
    await ev(page, "practice.complete").click();
    await expect(stage(page).locator("[data-message]")).toBeVisible();
  });

  test("la franja del laboratorio no tapa lo que recibe el foco", async ({ page }) => {
    await open(page);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await ev(page, "welcome.first").focus();
    const [banner, el] = await Promise.all([
      page.locator("[role=note]").first().boundingBox(),
      ev(page, "welcome.first").boundingBox(),
    ]);
    expect(el!.y, "el botón enfocado queda bajo la franja, no tapado").toBeGreaterThanOrEqual(banner!.y + banner!.height - 1);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingTop)).not.toBe("auto");
  });

  test("saludo del inicio: animado solo en la primera visita por usuario, luego neutral y quieto", async ({ page }) => {
    await open(page);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.evaluate(() => localStorage.clear()); // la carga anterior ya había registrado la primera visita
    await page.reload({ waitUntil: "networkidle" });
    const lab = page.locator("[data-greeting-lab]");
    const root = lab.locator(".xiaomo-root");
    const img = root.locator("img");
    await expect(root).toHaveAttribute("data-xiaomo-state", "playing");
    await expect(img).toHaveAttribute("data-motion", "greet");
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("renshi:alumno:saludo:v1:")))).toEqual(["renshi:alumno:saludo:v1:lab-a"]);
    // Volver a entrar: neutral y sin movimiento.
    await lab.locator("[data-greeting-enter]").click();
    await expect(root).toHaveAttribute("data-xiaomo-state", "static");
    await expect(img).not.toHaveAttribute("data-motion", /.+/);
    await expect(img).toHaveAttribute("src", /\/neutral\./);
    // Otro usuario del mismo dispositivo: su primera visita.
    await lab.locator("[data-control=greeting-user]").selectOption("lab-b");
    await expect(img).toHaveAttribute("data-motion", "greet");
    // Recargar la página no vuelve a saludar al usuario A.
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator("[data-greeting-lab] .xiaomo-root")).toHaveAttribute("data-xiaomo-state", "static");
    // Sin marca, vuelve a ser primera visita.
    await page.locator("[data-greeting-clear]").click();
    await expect(page.locator("[data-greeting-lab] img")).toHaveAttribute("data-motion", "greet");
  });
});

// maxDuration (prop de <Xiaomo>): probado con el configurador del Lab y un reloj falso.
test.describe("Xiaomo · maxDuration", () => {
  const preview = (page: Page) => page.locator("[data-testid=xiaomo-preview] .xiaomo-root");
  const cfg = (page: Page, name: string) => page.locator("[aria-labelledby=xiaomo-config]").getByRole("button", { name, exact: true });
  const configure = async (page: Page, o: { animation?: string; ms?: number }) => {
    await page.locator(`${CONFIG_SEL}`).nth(1).selectOption(o.animation ?? "loading");
    await page.getByTestId("xiaomo-max-duration").selectOption(String(o.ms ?? 1000));
  };
  const CONFIG_SEL = "[aria-labelledby=xiaomo-config] select";

  test("al cumplirse queda estática, y reiniciar vuelve a mover", async ({ page }) => {
    await page.clock.install();
    await open(page);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await configure(page, {});
    await expect(preview(page)).toHaveAttribute("data-xiaomo-state", "playing");
    await page.clock.runFor(900);
    await expect(preview(page)).toHaveAttribute("data-xiaomo-state", "playing");
    await page.clock.runFor(200);
    await expect(preview(page)).toHaveAttribute("data-xiaomo-state", "static");
    await expect(preview(page).locator("img")).not.toHaveAttribute("data-motion", /.+/);
    await cfg(page, "Reiniciar").click();
    await expect(preview(page)).toHaveAttribute("data-xiaomo-state", "playing");
  });

  test("movimiento reducido: sin temporizador y sin cambio de estado", async ({ page }) => {
    await page.clock.install();
    await open(page);
    await configure(page, {});
    await cfg(page, "Reducido (simulado)").click();
    await expect(preview(page)).toHaveAttribute("data-xiaomo-state", "reduced");
    await page.clock.runFor(3000);
    await expect(preview(page)).toHaveAttribute("data-xiaomo-state", "reduced");
  });

  test("en pausa no corre el tiempo; al reanudar cuenta de nuevo", async ({ page }) => {
    await page.clock.install();
    await open(page);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await configure(page, {});
    await cfg(page, "Pausar").click();
    await expect(preview(page)).toHaveAttribute("data-xiaomo-state", "paused");
    await page.clock.runFor(3000);
    await expect(preview(page)).toHaveAttribute("data-xiaomo-state", "paused");
    await cfg(page, "Reproducir").click();
    await expect(preview(page)).toHaveAttribute("data-xiaomo-state", "playing");
    await page.clock.runFor(1100);
    await expect(preview(page)).toHaveAttribute("data-xiaomo-state", "static");
  });

  test("no deja temporizadores vivos al cambiar de estado ni al desmontar", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => {
      const live = new Map<unknown, number>();
      const st = window.setTimeout.bind(window), ct = window.clearTimeout.bind(window);
      window.setTimeout = ((fn: TimerHandler, ms?: number, ...a: unknown[]) => {
        const id = st((...x: unknown[]) => { live.delete(id); (fn as (...a: unknown[]) => void)(...x); }, ms, ...a);
        if (ms === 1000 || ms === 5000) live.set(id, ms);
        return id;
      }) as typeof window.setTimeout;
      window.clearTimeout = ((id?: number) => { live.delete(id); ct(id); }) as typeof window.clearTimeout;
      (window as unknown as { __live: () => number[] }).__live = () => [...live.values()];
    });
    await open(page);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const live = () => page.evaluate(() => (window as unknown as { __live: () => number[] }).__live().filter((ms) => ms === 1000).length);
    expect(await live()).toBe(0);
    await configure(page, {});
    await expect.poll(live).toBe(1);
    await configure(page, { animation: "none" });
    await expect.poll(live, "cambiar la animación limpia el temporizador").toBe(0);
    await configure(page, {});
    await expect.poll(live).toBe(1);
    await cfg(page, "Reducido (simulado)").click();
    await expect.poll(live, "movimiento reducido").toBe(0);
    await cfg(page, "Según el sistema").click();
    await expect.poll(live).toBe(1);
    await cfg(page, "Pausar").click();
    await expect.poll(live, "pausa").toBe(0);
    // Desmontar: la mascota del escenario de Experience (5 s) se retira antes de cumplirse.
    const five = () => page.evaluate(() => (window as unknown as { __live: () => number[] }).__live().filter((ms) => ms === 5000).length);
    await control(page, "motion").selectOption("no-preference");
    await page.locator(`${SECTION} [data-load="900"]`).click();
    await expect.poll(five).toBe(1);
    await page.getByRole("button", { name: "Retirar a Xiaomo" }).click();
    await expect.poll(five, "desmontar").toBe(0);
    expect(errors).toEqual([]);
  });
});

const GRAMMAR = JSON.parse(readFileSync("contenido/gramatica-hsk1-piloto.json", "utf8")) as { points: { prompts: { es: string; answers: string[] }[] }[] };

// Piloto: pantalla de resultados real (practice.complete) en /lab/xiaomo/pilot, con la lección de ejemplo y sin sesión.
test.describe("Piloto · pantalla de resultados", () => {
  const PILOT = "/es/lab/xiaomo/pilot";
  const moment = (page: Page) => page.locator("[data-xiaomo-moment]");

  async function finishCard(page: Page) {
    for (let i = 0; i < 40 && !(await page.getByRole("heading", { name: "¡Práctica completada!" }).isVisible()); i++) {
      const show = page.getByRole("button", { name: "Mostrar respuesta" });
      if (await show.isVisible()) await show.click();
      else await page.getByRole("group", { name: /Qué tal la recordabas/ }).getByRole("button", { name: "Bien", exact: true }).click();
    }
    await expect(page.getByRole("heading", { name: "¡Práctica completada!" })).toBeVisible();
  }
  async function finishSheet(page: Page) {
    for (let i = 0; i < 40 && !(await page.getByRole("heading", { name: "¡Práctica completada!" }).isVisible()); i++) {
      await page.getByRole("button", { name: /Siguiente|Terminar|Seguir|Continuar|Listo/ }).last().click();
    }
    await expect(page.getByRole("heading", { name: "¡Práctica completada!" })).toBeVisible();
  }

  // La cara depende de cómo salió (D51); solo celebra, con movimiento, si salió todo.
  const mood = (page: Page) => page.locator(".fin-xm");
  async function finishGrammar(page: Page) {
    const prompts = new Map(GRAMMAR.points.flatMap((p) => p.prompts).map((p) => [p.es, p.answers[0]]));
    for (let i = 1; i <= 5; i++) {
      await expect(page.getByText(`${i} / 5`)).toBeVisible();
      const es = (await page.locator(".gra-es").textContent())!.replace("Escribe en chino:", "").trim();
      await page.locator(".hoja textarea").fill(prompts.get(es)!);
      await page.getByRole("button", { name: "Comprobar" }).click();
      await page.getByRole("button", { name: i === 5 ? "Terminar" : "Siguiente" }).click();
    }
    await expect(page.getByRole("heading", { name: "¡Práctica completada!" })).toBeVisible();
  }

  test("tarjeta de estudio: sin nota, Xiaomo saluda quieto y decorativo", async ({ page }) => {
    const { requests, errors } = await open(page, `${PILOT}?p=tarjeta`);
    await expect(mood(page)).toHaveCount(0); // mientras se estudia no hay mascota
    await finishCard(page);
    const m = mood(page);
    await expect(m).toHaveAttribute("data-mood", "reviewed");
    await expect(m).toHaveAttribute("aria-hidden", "true");
    await expect(m.locator("img")).toHaveAttribute("src", /default/);
    await expect(m.locator("img")).not.toHaveAttribute("data-motion", /.+/);
    expect((await m.boundingBox())!.height).toBe(208); // la hoja de cuaderno en escritorio (D25)
    await expect(page.getByRole("link", { name: "Elegir otra práctica" })).toBeVisible();
    expect(requests.filter((u) => /\/motion\/webp\//.test(u))).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("todo bien: Xiaomo celebra una vez, decorativo", async ({ page }) => {
    const { requests } = await open(page, `${PILOT}?p=gramatica`);
    await finishGrammar(page);
    await expect(mood(page)).toHaveAttribute("data-mood", "all");
    const m = moment(page);
    await expect(m).toHaveAttribute("data-xiaomo-moment", "practice.complete");
    await expect(m).toHaveAttribute("aria-hidden", "true");
    await expect(m.locator("img")).toHaveAttribute("alt", "");
    await expect(m.locator("img")).toHaveAttribute("src", /celebrating/);
    expect(requests.filter((u) => /\/motion\/webp\//.test(u))).toEqual([]);
  });

  test("con movimiento reducido: la pose queda quieta", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, `${PILOT}?p=gramatica`);
    await finishGrammar(page);
    await expect(moment(page).locator(".xiaomo-root")).toHaveAttribute("data-xiaomo-state", /static|reduced/);
    await expect(moment(page).locator("img")).not.toHaveAttribute("data-motion", /.+/);
  });

  test("320 px: el botón de seguir sigue a la vista y no hay desborde", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, `${PILOT}?p=tarjeta`);
    await finishCard(page);
    const link = page.getByRole("link", { name: "Elegir otra práctica" });
    await link.scrollIntoViewIfNeeded();
    await expect(link).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });

  test("ficha de palabras nuevas: misma pantalla de resultados con Xiaomo", async ({ page }) => {
    await open(page, `${PILOT}?p=ficha`);
    await finishSheet(page);
    await expect(mood(page)).toHaveAttribute("data-mood", "learned");
    await expect(mood(page).locator("img")).toHaveAttribute("src", /studying/);
  });
});

// Piloto, segunda tanda: nota cultural, FeedbackPanel y estados vacíos con los componentes reales.
test.describe("Piloto · nota cultural, respuestas objetivas y estados vacíos", () => {
  const PILOT = "/es/lab/xiaomo/pilot";
  const moment = (page: Page) => page.locator("[data-xiaomo-moment]");

  test("nota cultural: Xiaomo (discovering) aparece al abrirla, discreta, y no repite en esa tarjeta", async ({ page }) => {
    const { requests } = await open(page, `${PILOT}?p=cultura`);
    await expect(moment(page)).toHaveCount(0);
    const open_ = page.getByRole("button", { name: "Nota cultural" });
    await open_.click();
    const m = moment(page);
    await expect(m).toHaveAttribute("data-xiaomo-moment", "word.culture");
    await expect(m.locator("img")).toHaveAttribute("src", /discovering/);
    await expect(m.locator("img")).toHaveAttribute("data-motion", "appear");
    const box = (await m.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(64);
    expect(box.height).toBeLessThanOrEqual(96);
    await expect(page.getByText(/Nota cultural de ejemplo|\S{10,}/).first()).toBeVisible();
    // Cerrar y volver a abrir: la misma tarjeta no repite la mascota ni deja hueco.
    await open_.click();
    await open_.click();
    await expect(moment(page)).toHaveCount(0);
    expect(requests.filter((u) => /\/motion\/webp\//.test(u))).toEqual([]);
  });

  test("nota cultural con movimiento reducido: aparece quieta", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, `${PILOT}?p=cultura`);
    await page.getByRole("button", { name: "Nota cultural" }).click();
    await expect(moment(page).locator("img")).toHaveAttribute("src", /discovering/);
    await expect(moment(page).locator("img")).not.toHaveAttribute("data-motion", /.+/);
  });

  test("escuchar: el feedback de acierto y fallo va sin Xiaomo (2026-12-14)", async ({ page }) => {
    await open(page, `${PILOT}?p=oir`);
    let answered = 0;
    for (let i = 0; i < 10; i++) {
      await page.locator("main ul button").first().click();
      await expect(page.getByRole("status").getByRole("button").last()).toBeVisible();
      await expect(moment(page)).toHaveCount(0);
      answered++;
      await page.getByRole("status").getByRole("button").last().click();
      if (await page.getByRole("heading", { name: "¡Práctica completada!" }).isVisible()) break;
    }
    expect(answered).toBeGreaterThan(1);
  });

  test("estados vacíos: neutral para el alumno y explaining para el docente, quietos y con una sola mascota", async ({ page }) => {
    await open(page, `${PILOT}?p=vacio-alumno`);
    let box = page.locator("[data-empty-state=student]");
    await expect(box.locator(".xiaomo-root")).toHaveCount(1);
    await expect(box.locator("img")).toHaveAttribute("src", /neutral/);
    await expect(box.locator("img")).not.toHaveAttribute("data-motion", /.+/);
    await expect(box.locator(".xiaomo-root")).toHaveAttribute("data-xiaomo-state", "static");
    await page.goto(`${PILOT}?p=vacio-docente`, { waitUntil: "networkidle" });
    box = page.locator("[data-empty-state=teacher]");
    await expect(box.locator(".xiaomo-root")).toHaveCount(1);
    await expect(box.locator("img")).toHaveAttribute("src", /explaining/);
    await expect(box.locator("img")).not.toHaveAttribute("data-motion", /.+/);
    await expect(page.locator("main .xiaomo-root")).toHaveCount(1);
  });
});


// Piloto, ejercicios objetivos: Pinyin, Ordenar, Completar y Elegir con los componentes reales y los
// datos de ejemplo fijos del banco (sin base de datos ni sesión: no se guarda nada).
// Correcto → happy; incorrecto (también «Casi: el tono») → encouraging. Gramática y las
// autoevaluaciones no reaccionan: no pasan `xiaomo` a su FeedbackPanel.
test.describe("Piloto · ejercicios objetivos", () => {
  const PILOT = "/es/lab/xiaomo/pilot";
  // Debe coincidir con BENCH_WORDS de src/lib/xiaomo-bench-sample.ts.
  const WORDS = [
    { hanzi: "茶", pinyin: "chá", es: "té", sentence: { es: "Me gusta beber té.", tiles: ["我", "喜欢", "喝", "茶"] } },
    { hanzi: "喝", pinyin: "hē", es: "beber", sentence: { es: "Quiero beber agua.", tiles: ["我", "想", "喝", "水"] } },
    { hanzi: "水", pinyin: "shuǐ", es: "agua", sentence: { es: "Dame un vaso de agua, por favor.", tiles: ["请", "给", "我", "一", "杯", "水"] } },
    { hanzi: "书", pinyin: "shū", es: "libro", sentence: { es: "Este es mi libro.", tiles: ["这", "是", "我", "的", "书"] } },
    { hanzi: "朋友", pinyin: "péngyou", es: "amigo", sentence: { es: "Él es mi amigo.", tiles: ["他", "是", "我", "的", "朋友"] } },
  ];
  type Word = (typeof WORDS)[number];
  const moment = (page: Page) => page.locator("[data-xiaomo-moment]");
  const panel = (page: Page) => page.getByRole("status");
  const options = (page: Page) => page.locator("main ul button");
  const toneless = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
  const exact = (s: string) => new RegExp(`^${s}$`);
  const wordByHanzi = async (page: Page): Promise<Word> => {
    // La pregunta pinta el hanzi en casillas 米字格, una por carácter.
    const hanzi = (await page.locator('main div[lang="zh-Hans"]').first().textContent())!.replace(/\s/g, "");
    return WORDS.find((w) => w.hanzi === hanzi)!;
  };
  const wordBySentence = async (page: Page): Promise<Word> => {
    for (const w of WORDS) if (await page.getByText(w.sentence.es, { exact: true }).filter({ visible: true }).count()) return w;
    throw new Error("pregunta desconocida");
  };
  /** Pulsa la opción que lleva el hanzi de la palabra (acierto) o cualquiera que no (fallo). */
  const pickByHanzi = (page: Page, w: Word, ok: boolean) =>
    (ok ? options(page).filter({ hasText: w.hanzi }) : options(page).filter({ hasNotText: w.hanzi })).first().click();

  type Game = {
    id: string;
    /** Responde la pregunta que hay en pantalla, bien o mal, y deja el panel de resultado visible. */
    answer(page: Page, ok: boolean): Promise<void>;
    /** El botón de audio tras responder: va en el contenido (la tarjeta o la respuesta), no en el panel. */
    audio(page: Page): Locator;
  };
  const GAMES: Game[] = [
    {
      id: "pinyin",
      audio: (page) => page.getByRole("button", { name: /^Oír .+ otra vez$/ }),
      async answer(page, ok) {
        const w = await wordByHanzi(page);
        await page.locator("#pinyin-answer").fill(ok ? w.pinyin : "zzz");
        await page.getByRole("button", { name: "Comprobar" }).click();
      },
    },
    {
      id: "elegir",
      audio: (page) => page.getByRole("button", { name: /^Oír .+ otra vez$/ }),
      async answer(page, ok) {
        if (await page.getByRole("heading", { name: "¿Qué significa?" }).isVisible()) {
          // Se ve el hanzi; las opciones son significados.
          const w = await wordByHanzi(page);
          await (ok ? options(page).filter({ hasText: exact(w.es) }) : options(page).filter({ hasNotText: exact(w.es) })).first().click();
        } else {
          // Se lee el significado; las opciones son hanzi.
          const meaning = (await page.getByTestId("meaning").textContent())!.trim();
          await pickByHanzi(page, WORDS.find((x) => x.es === meaning)!, ok);
        }
      },
    },
    {
      id: "completar",
      audio: (page) => page.getByRole("button", { name: "Oír la frase otra vez" }),
      async answer(page, ok) {
        await pickByHanzi(page, await wordBySentence(page), ok);
      },
    },
    {
      id: "ordenar",
      audio: (page) => page.getByRole("button", { name: "Oír la frase" }),
      async answer(page, ok) {
        const w = await wordBySentence(page);
        if (ok) for (const t of w.sentence.tiles) await page.getByRole("button", { name: `Poner ${t}`, exact: true }).click();
        // En el banco las piezas están barajadas y nunca en su orden: colocarlas tal cual falla seguro.
        else for (let i = 0; i < w.sentence.tiles.length; i++) await page.getByRole("button", { name: /^Poner / }).first().click();
        await page.getByRole("button", { name: "Comprobar" }).click();
      },
    },
  ];

  /** Anota lo que se le pide a la síntesis de voz (no suena nada). */
  async function spyVoice(page: Page) {
    await page.addInitScript(() => {
      const w = window as unknown as { __speech: string[] };
      w.__speech = [];
      Object.defineProperty(window, "speechSynthesis", {
        configurable: true,
        value: { speak: (u: { text: string }) => w.__speech.push(u.text), cancel: () => {}, getVoices: () => [] },
      });
      // La voz suena con el mp3 de Azure si existe (speakChinese) y cae a la del navegador: se espían los dos.
      (window as unknown as Record<string, unknown>).Audio = function (this: Record<string, unknown>, src: string) {
        this.src = src;
        this.play = () => { w.__speech.push(src); return Promise.resolve(); };
        this.pause = () => {};
      };
      if (!("SpeechSynthesisUtterance" in window)) {
        (window as unknown as Record<string, unknown>).SpeechSynthesisUtterance = function (this: { text: string }, t: string) { this.text = t; };
      }
    });
  }
  const spoken = (page: Page) => page.evaluate(() => (window as unknown as { __speech: string[] }).__speech);
  const boxes = (page: Page) =>
    page.evaluate(() => {
      const r = (el: Element | null) => {
        const b = el?.getBoundingClientRect();
        return b ? [b.x, b.y, b.width, b.height].map((n) => Math.round(n * 10) / 10) : null;
      };
      const status = document.querySelector("[role=status]");
      const buttons = status?.querySelectorAll("button");
      return { panel: r(status ?? null), action: r(buttons?.[buttons.length - 1] ?? null), main: r(document.querySelector("main")), header: r(document.querySelector("header")) };
    });

  for (const g of GAMES) {
    test.describe(g.id, () => {
      test("sin Xiaomo en el feedback: fallo y luego acierto, solo el resultado en el panel", async ({ page }) => {
        const { errors } = await open(page, `${PILOT}?p=${g.id}`);
        await g.answer(page, false);
        await expect(panel(page)).toBeVisible();
        await expect(panel(page)).not.toContainText("vuelve");
        await expect(moment(page)).toHaveCount(0);
        await panel(page).getByRole("button").last().click();
        await g.answer(page, true); // lo fallado no vuelve: ahora hay otra pregunta
        await expect(panel(page)).toContainText("¡Bien!");
        await expect(moment(page)).toHaveCount(0);
        expect(errors).toEqual([]);
      });

      test("el panel no salta ni mueve los controles después de responder", async ({ page }) => {
        await open(page, `${PILOT}?p=${g.id}`);
        await g.answer(page, false);
        await expect(panel(page)).toBeVisible();
        const first = await boxes(page);
        await page.waitForTimeout(1600); // en Ordenar, lo que dura la animación de «Era así»
        expect(await boxes(page)).toEqual(first);
        // El botón de seguir sigue a la vista dentro del panel, también a 320 px, sin desborde.
        await page.setViewportSize({ width: 320, height: 568 });
        await expect(panel(page).getByRole("button").last()).toBeInViewport();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      });

      test("responder no dispara voz y «Oír» funciona", async ({ page }) => {
        await spyVoice(page);
        const { requests } = await open(page, `${PILOT}?p=${g.id}`);
        await g.answer(page, false);
        await expect(panel(page)).toBeVisible();
        await page.waitForTimeout(600);
        expect(await spoken(page), "responder no dispara voz").toEqual([]);
        expect(await page.locator("audio, video").count()).toBe(0);
        expect(requests.filter((u) => /\.(mp3|wav|ogg|m4a|aac)(\?|$)/.test(u))).toEqual([]);
        await g.audio(page).click();
        // Las palabras con audio de Azure suenan desde un archivo; las frases, con la voz del sistema.
        const azure = () => requests.filter((u) => /\/audio\/azure\//.test(u)).length;
        await expect.poll(async () => (await spoken(page)).length + azure()).toBe(1);
      });
    });
  }

  test("pinyin · «Casi: el tono»: sigue contando como fallo", async ({ page }) => {
    await open(page, `${PILOT}?p=pinyin`);
    const w = await wordByHanzi(page);
    await page.locator("#pinyin-answer").fill(toneless(w.pinyin)); // las letras bien, sin los tonos
    await page.getByRole("button", { name: "Comprobar" }).click();
    await expect(panel(page)).toContainText("Casi: el tono");
    // La evaluación no cambió: se marca en rojo y el panel solo dice el resultado.
    await expect(page.locator(".pin-syl[data-state=wrong]").first()).toBeVisible();
  });

  test("ordenar · al fallar, tu orden se queda, solo se señala lo que hay que mover y «Era así» trae la frase con su porqué", async ({ page }) => {
    for (const reduce of [false, true]) {
      await page.emulateMedia({ reducedMotion: reduce ? "reduce" : "no-preference" });
      await open(page, `${PILOT}?p=ordenar`);
      const w = await wordBySentence(page);
      await GAMES[3].answer(page, false);
      await expect(page.getByLabel("Tu frase")).toBeVisible();
      const answer = page.getByRole("region", { name: "Era así" });
      await expect(answer.locator("[data-ord-answer]")).toHaveText(w.sentence.tiles.map((t) => new RegExp(`${t}。?$`)));
      await expect(answer.getByRole("button", { name: "Oír la frase" })).toBeVisible();
      await expect(answer.locator(".ord-why")).toHaveText(/\S/);
      const red = await page.locator("[data-ord-line][data-move]").count();
      expect(red).toBeGreaterThan(0);
      expect(red).toBeLessThan(w.sentence.tiles.length);
      await expect(answer.locator("[data-move]")).toHaveCount(red);
    }
  });

  test("la respuesta va en el contenido: el panel de Oír y Pinyin solo dice el resultado, y el de Completar compara al fallar", async ({ page }) => {
    for (const id of ["completar", "oir", "pinyin"]) {
      await open(page, `${PILOT}?p=${id}`);
      if (id === "pinyin") {
        await page.locator("#pinyin-answer").fill("zzz");
        await page.getByRole("button", { name: "Comprobar" }).click();
        // La tarjeta muestra cómo se escribe, con su audio.
        await expect(page.locator("main").getByText("Se escribe:")).toBeAttached();
      } else {
        await options(page).first().click();
        // La correcta lleva ✓ y, en Oír, su significado; si fallaste, la tuya dice qué es.
        const correct = options(page).filter({ hasText: "(la correcta)" });
        await expect(correct).toHaveCount(1);
        if (id === "oir") await expect(correct.locator(".oir-main")).toHaveText(/\S/);
        const mine = options(page).filter({ hasText: "(tu respuesta, incorrecta)" });
        if (await mine.count()) await (id === "oir" ? expect(mine.locator(".oir-main")).toHaveText(/\S/) : expect(mine).toContainText("es «"));
      }
      if (id !== "completar") await expect(panel(page).locator('[lang="zh-Hans"]')).toHaveCount(0);
      // Solo «Siguiente» y la bandera de «Reportar».
      await expect(panel(page).getByRole("button")).toHaveCount(2);
      await expect(panel(page).getByRole("button", { name: /^Reportar/ })).toBeVisible();
    }
  });

  test("¿Cómo se lee?: al responder, acierto o fallo, la palabra sale en una oración de ejemplo", async ({ page }) => {
    await open(page, `${PILOT}?p=sonidos`);
    const context = page.getByRole("region", { name: "En contexto" });
    for (let i = 0; i < 3; i++) {
      // Antes de elegir no hay oración (nada se adelanta a la lectura).
      await expect(context).toHaveCount(0);
      await page.locator("main ul li button").nth(i % 2).click();
      await expect(context).toBeVisible();
      // La palabra va resaltada en las tres líneas (hanzi, pinyin y traducción), con su audio.
      for (const lang of ["zh-Hans", "zh-Latn", "es"]) await expect(context.locator(`[lang="${lang}"] strong`)).toHaveCount(1);
      await expect(context.getByRole("button", { name: "Oír la frase" })).toBeVisible();
      // Sin caja «Elegiste / Era»: si fallaste, tu opción dice lo que de verdad es.
      await expect(page.getByText("Elegiste", { exact: true })).toHaveCount(0);
      const mine = page.locator("main ul li button").filter({ has: page.locator("svg.lucide-x") });
      // (una lectura que no es de ninguna palabra la explica el panel).
      if (await mine.count()) await expect(page.getByRole("status")).toContainText(/Cambia|No era esa/);
      await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
    }
  });

  for (const game of ["elegir", "oir", "pinyin"]) {
    test(`${game}: al responder, la palabra sale en una oración de ejemplo`, async ({ page }) => {
      await open(page, `${PILOT}?p=${game}`);
      const context = page.getByRole("region", { name: "En contexto" });
      for (let i = 0; i < 2; i++) {
        await expect(context).toHaveCount(0);
        if (game === "pinyin") {
          await page.locator("#pinyin-answer").fill("xx");
          await page.getByRole("button", { name: "Comprobar" }).click();
        } else {
          await page.locator("main ul li button").nth(i).click();
        }
        await expect(context).toBeVisible();
        await expect(context.locator('[lang="zh-Hans"] strong')).toHaveCount(1);
        await expect(context.getByRole("button", { name: "Oír la frase" })).toBeVisible();
        await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
      }
    });
  }

  test("10 son 10: lo fallado no vuelve a la tanda, se refuerza aparte y el resultado no cambia", async ({ page }) => {
    const elegir = GAMES.find((g) => g.id === "elegir")!;
    await open(page, `${PILOT}?p=elegir`);
    const order = async () => (await options(page).allTextContents()).map((t) => t.trim());
    const counter = (n: number, of: number) => page.getByText(`${n} / ${of}`, { exact: true });
    const next = () => panel(page).getByRole("button").last().click();
    const total = WORDS.length;
    const first = await order();
    // Falla las dos primeras y acierta el resto: el total no se mueve.
    for (let i = 0; i < total; i++) {
      await expect(counter(i + 1, total)).toBeVisible();
      await elegir.answer(page, i > 1);
      await expect(counter(i + 1, total)).toBeVisible();
      await next();
    }
    await expect(page.getByRole("heading", { name: "¡Práctica completada!" })).toBeFocused();
    await expect(page.getByText(`${total - 2} de ${total} a la primera`)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Palabras para reforzar · 2" })).toBeVisible();
    await expect(page.getByRole("heading", { name: `Correctas · ${total - 2}` })).toBeVisible();

    // El refuerzo es otra tanda, de 2, con las opciones en otro sitio.
    await page.getByRole("button", { name: "Reforzar 2 palabras" }).click();
    await expect(counter(1, 2)).toBeVisible();
    const again = await order();
    expect([...again].sort()).toEqual([...first].sort());
    again.forEach((o, i) => expect(o).not.toBe(first[i]));
    await elegir.answer(page, true);
    await next();
    await elegir.answer(page, false);
    await expect(counter(2, 2)).toBeVisible();
    await next();
    await expect(page.getByText(`${total - 2} de ${total} a la primera`)).toBeVisible();
    await expect(page.getByText("Recuperaste 1 de 2 al reforzar.")).toBeVisible();

    await page.getByRole("button", { name: "Reforzar 1 palabra" }).click();
    await elegir.answer(page, true);
    await next();
    await expect(page.getByText("Recuperaste 2 de 2 al reforzar.")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Reforzar \d/ })).toHaveCount(0);
  });

  for (const id of ["elegir", "completar", "oir", "pinyin", "tonos", "ordenar", "sonidos"]) {
    test(`${id}: al final, cada palabra fallada abre su ficha con la frase`, async ({ page }) => {
      await open(page, `${PILOT}?p=${id}`);
      const done = page.getByRole("heading", { name: "¡Práctica completada!" });
      // Siempre la primera opción (o una letra suelta): así hay falladas.
      for (let i = 0; i < 40 && !(await done.count()); i++) {
        if (id === "pinyin") {
          await page.locator("#pinyin-answer").fill("x");
          await page.getByRole("button", { name: "Comprobar" }).click();
        } else if (id === "tonos") {
          await page.locator(".ton-keys").waitFor();
          for (let n = await page.locator(".ton-work .pin-syl").count(); n > 0; n--) await page.locator(".ton-keys button").first().click();
          const check = page.getByRole("button", { name: "Comprobar" });
          if (await check.count()) await check.click();
        } else if (id === "ordenar") {
          await GAMES[3].answer(page, false);
        } else await page.locator("main ul li button").first().click();
        await page.getByRole("button", { name: /^(Siguiente( palabra)?|Terminar)$/ }).click();
      }
      await expect(done).toBeVisible();
      // El mismo final en todas, y ningún hanzi se sale de su casilla.
      await expect(page.getByRole("heading", { name: /^(Palabras|Frases) para reforzar · \d+$/ })).toBeVisible();
      await expect(page.getByRole("button", { name: /^Reforzar \d+ (palabra|frase)s?$/ })).toBeVisible();
      const loose = await page.locator("main li .cua-cell > span").evaluateAll((all) => all.filter((e) => {
        const [r, box] = [e.getBoundingClientRect(), e.parentElement!.getBoundingClientRect()];
        return r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1;
      }).map((e) => e.textContent));
      expect(loose).toEqual([]);
      if (id !== "ordenar") expect(await page.locator("main li .cua-cell > span").count()).toBeGreaterThan(0);
      const word = page.locator("main li button").first();
      const hanzi = (await word.locator("[lang='zh-Hans']").first().textContent())!.trim();
      await word.click();
      const sheet = page.getByRole("dialog");
      await expect(sheet.getByRole("region", { name: "Frase en contexto" })).toContainText(id === "ordenar" ? hanzi.slice(0, 2) : hanzi);
      await page.keyboard.press("Escape");
      await expect(sheet).toHaveCount(0);
      await expect(word).toBeFocused();
      await expect(done).toBeVisible();
    });
  }

  test("ninguna mascota durante la práctica, ni al responder ni entre preguntas", async ({ page }) => {
    await open(page, `${PILOT}?p=pinyin`);
    for (let i = 0; i < 4; i++) {
      await GAMES[0].answer(page, i % 2 === 0);
      await expect(page.locator(".xiaomo-root")).toHaveCount(0);
      await panel(page).getByRole("button").last().click();
      await expect(page.locator(".xiaomo-root")).toHaveCount(0);
    }
  });

  test("Reportar: la bandera sale tras responder, también al acertar, y abre «¿Qué está mal?» con cuatro motivos", async ({ page }) => {
    const reasons = ["La respuesta correcta está mal", "Mi respuesta también vale", "La pregunta está mal", "Otro problema"];
    const flag = page.getByRole("button", { name: /^Reportar/ });
    const { errors } = await open(page, `${PILOT}?p=elegir`);
    // Antes de responder no hay bandera.
    await expect(flag).toHaveCount(0);
    const elegir = GAMES.find((g) => g.id === "elegir")!;
    for (const ok of [true, false]) {
      await elegir.answer(page, ok);
      await expect(panel(page)).toHaveClass(ok ? /border-rating-3/ : /border-rating-1/);
      await expect(panel(page).getByRole("button", { name: /^Reportar/ })).toBeVisible();
      await flag.click();
      const dialog = page.getByRole("dialog", { name: "¿Qué está mal?" });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole("radio")).toHaveCount(4);
      for (const r of reasons) await expect(dialog.getByRole("radio", { name: r })).toBeVisible();
      await expect(dialog.getByRole("textbox", { name: "Cuéntanos más (opcional)" })).toHaveAttribute("maxlength", "500");
      // Sin sesión (banco de pruebas): se puede elegir, pero Enviar queda desactivado y dice por qué.
      await dialog.getByRole("radio", { name: reasons[3] }).check();
      await expect(dialog.getByText("Entra con tu cuenta para reportar.")).toBeVisible();
      await expect(dialog.getByRole("button", { name: "Enviar" })).toBeDisabled();
      // Cerrar no avanza la práctica: el panel sigue y el foco vuelve a la bandera.
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      await expect(flag).toBeFocused();
      await expect(page.getByText(`${ok ? 1 : 2} / ${WORDS.length}`, { exact: true })).toBeVisible();
      await panel(page).getByRole("button").last().click();
    }
    // Una sola pieza para todos: también en ¿Cómo se lee? y en Gramática.
    await open(page, `${PILOT}?p=sonidos`);
    await page.locator("main ul li button").first().click();
    await flag.click();
    await expect(page.getByRole("dialog", { name: "¿Qué está mal?" }).getByRole("radio")).toHaveCount(4);
    await page.keyboard.press("Escape");
    await open(page, `${PILOT}?p=gramatica`);
    await page.getByRole("button", { name: "No sé" }).click();
    await expect(panel(page).getByRole("button", { name: /^Reportar/ })).toBeVisible();
    expect(errors).toEqual([]);
  });
});
