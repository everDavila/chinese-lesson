import { expect, test, type Page } from "@playwright/test";

// Xiaomo Lab (/lab/xiaomo): pruebas del componente <Xiaomo> en Chromium real.
// Cómo correrlas (servidor de desarrollo ya levantado en ese puerto):
//   PLAYWRIGHT_PORT=3030 npm run test:xiaomo
// No tocan la base de datos ni necesitan sesión. Las capturas van como adjuntos
// del informe (testInfo.attach), no a rutas temporales.

const LAB = "/es/lab/xiaomo";
const CSS_ANIMATIONS = ["float", "breathe", "appear", "jump", "greet", "celebrate", "loading", "rest"];
const FRAME_ANIMATIONS = ["blink", "articulated-wave", "ink-reveal", "pendant-swing", "curl-sway", "tail-flow", "organic-idle", "ink-transform", "ink-reassemble"];
const HEAVY = ["organic-idle", "ink-transform", "ink-reassemble"];
// Controles del configurador, en el orden en que aparecen: expresión, animación y tamaño.
const CONFIG = "[aria-labelledby=xiaomo-config] select";

// Ruido del entorno de desarrollo que no es un fallo de la página.
const noise = (line: string) => !/Download the React DevTools|\[Fast Refresh\]|HMR|Failed to load resource/.test(line);

async function openLab(page: Page) {
  const logs: string[] = [];
  const requests: string[] = [];
  const notFound: string[] = [];
  page.on("console", (m) => { if (["error", "warning"].includes(m.type())) logs.push(`${m.type()}: ${m.text()}`); });
  page.on("pageerror", (e) => logs.push(`pageerror: ${e.message}`));
  page.on("request", (r) => requests.push(r.url()));
  page.on("response", (r) => { if (r.status() === 404) notFound.push(r.url()); });
  await page.goto(LAB, { waitUntil: "networkidle" });
  return { logs, requests, notFound };
}

const animated = (requests: string[]) => requests.filter((u) => u.includes("/motion/webp/"));
const state = (page: Page) => page.getByTestId("xiaomo-state");
const preview = (page: Page) => page.locator("[data-testid=xiaomo-preview] img");

test.describe("Xiaomo Lab", () => {
  test.use({ reducedMotion: "no-preference" });

  test("carga sin errores de hidratación ni de consola", async ({ page }) => {
    const { logs } = await openLab(page);
    expect(await page.title()).toContain("Xiaomo");
    expect(logs.filter(noise).filter((l) => /hydrat|did not match/i.test(l))).toEqual([]);
    expect(logs.filter(noise)).toEqual([]);
  });

  test("galería: las 14 expresiones y se pueden seleccionar", async ({ page }) => {
    await openLab(page);
    const items = page.locator("[aria-labelledby=xiaomo-gallery] ul > li");
    await expect(items).toHaveCount(14);
    await items.nth(5).locator("button").click();
    await expect(page.locator("[aria-labelledby=xiaomo-gallery] p").last()).toContainText("studying");
  });

  test("laboratorio: 17 animaciones, ninguna se descarga antes de reproducir", async ({ page }) => {
    const { requests, notFound } = await openLab(page);
    await expect(page.locator("[data-testid^=anim-]")).toHaveCount(17);
    expect(animated(requests)).toEqual([]);
    for (const name of FRAME_ANIMATIONS) await expect(page.getByTestId(`anim-${name}`)).toBeVisible();
    expect(notFound).toEqual([]);
  });

  test("las 17 animaciones se activan, sin imágenes rotas", async ({ page }) => {
    await openLab(page);
    for (const name of [...CSS_ANIMATIONS, ...FRAME_ANIMATIONS]) {
      const card = page.getByTestId(`anim-${name}`);
      await card.getByRole("button", { name: /Reproducir/ }).click();
      const img = card.locator("img");
      if (FRAME_ANIMATIONS.includes(name)) await expect(img, name).toHaveAttribute("src", new RegExp(`/motion/webp/${name}\\.webp`));
      else await expect(img, name).toHaveAttribute("data-motion", name);
    }
    await page.waitForTimeout(1500);
    const broken = await page.evaluate(() => [...document.querySelectorAll("img")].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src));
    expect(broken).toEqual([]);
  });

  test("tarjeta: reproducir, pausar y reiniciar (WebP y CSS)", async ({ page }) => {
    await openLab(page);
    const blink = page.getByTestId("anim-blink");
    await blink.getByRole("button", { name: /Reproducir/ }).click();
    await expect(blink.locator("img")).toHaveAttribute("src", /\/motion\/webp\/blink\.webp/);
    await blink.getByRole("button", { name: /Pausar/ }).click();
    await expect(blink.locator("img")).not.toHaveAttribute("src", /\/motion\/webp\//);
    await blink.getByRole("button", { name: /Reiniciar/ }).click();
    await expect(blink.locator("img")).toHaveAttribute("src", /\/motion\/webp\/blink\.webp/);

    // CSS: la pausa conserva el movimiento y lo congela; no lo quita.
    const float = page.getByTestId("anim-float");
    await float.getByRole("button", { name: /Reproducir/ }).click();
    await expect(float.locator("img")).toHaveAttribute("data-motion", "float");
    expect(await float.locator("img").evaluate((i) => getComputedStyle(i).animationName)).toBe("xiaomo-float");
    await float.getByRole("button", { name: /Pausar/ }).click();
    await expect(float.locator("img")).toHaveAttribute("data-paused", "true");
    expect(await float.locator("img").evaluate((i) => getComputedStyle(i).animationPlayState)).toBe("paused");
  });

  test("configurador: pose incompatible, WebP animado y código JSX copiable", async ({ page, context, browserName }, testInfo) => {
    // Playwright solo concede los permisos del portapapeles en Chromium.
    if (browserName === "chromium") await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openLab(page);
    const info = page.getByTestId("xiaomo-info");
    await page.locator(CONFIG).nth(1).selectOption("blink");
    await page.locator(CONFIG).nth(0).selectOption("happy");
    await expect(page.getByRole("status").filter({ hasText: "estática" })).toBeVisible();
    await expect(info).toContainText("WebP estático");
    await page.locator(CONFIG).nth(0).selectOption("neutral");
    await expect(info).toContainText("fotogramas");
    const jsx = await page.getByTestId("xiaomo-jsx").innerText();
    expect(jsx).toContain('expression="neutral"');
    expect(jsx).toContain('animation="blink"');
    expect(jsx).toContain("size={128}");
    await page.getByRole("button", { name: "Copiar" }).click();
    // El portapapeles de Windows guarda los saltos como \r\n.
    if (browserName === "chromium") expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n")).toBe(jsx);
    await testInfo.attach("configurador", { body: await page.locator("[aria-labelledby=xiaomo-config]").screenshot(), contentType: "image/png" });
  });

  test("pausa manual y movimiento reducido son cosas distintas", async ({ page }) => {
    await openLab(page);
    await page.locator(CONFIG).nth(1).selectOption("jump");
    await expect(state(page)).toHaveText("En reproducción");
    await expect(preview(page)).toHaveAttribute("data-motion", "jump");

    // Pausa manual: conserva el movimiento (congelado) y se reanuda.
    await page.getByRole("button", { name: "Pausar" }).first().click();
    await expect(state(page)).toHaveText("En pausa (manual)");
    await expect(preview(page)).toHaveAttribute("data-paused", "true");
    await page.getByRole("button", { name: "Reproducir" }).first().click();
    await expect(state(page)).toHaveText("En reproducción");
    await page.getByRole("button", { name: "Reiniciar" }).first().click();
    await expect(preview(page)).toHaveAttribute("data-motion", "jump");

    // Movimiento reducido simulado: quita el movimiento, no lo congela.
    await page.getByRole("button", { name: /Reducido/ }).click();
    await expect(state(page)).toHaveText("Movimiento reducido (simulado)");
    await expect(preview(page)).not.toHaveAttribute("data-motion", /.+/);
    await expect(preview(page)).not.toHaveAttribute("data-paused", /.+/);
    await page.getByRole("button", { name: "Según el sistema" }).click();
    await expect(state(page)).toHaveText("En reproducción");
  });

  test("política de peso: sin permiso, las animaciones pesadas usan su alternativa ligera", async ({ page }) => {
    const { requests } = await openLab(page);
    // Las pesadas llevan su insignia en el laboratorio.
    for (const name of HEAVY) await expect(page.getByTestId(`heavy-${name}`)).toBeVisible();

    await page.locator(CONFIG).nth(1).selectOption("organic-idle");
    await expect(page.getByTestId("xiaomo-heavy-note")).toBeVisible();
    await expect(preview(page)).toHaveAttribute("data-motion", "float"); // CSS continuo por defecto
    expect(requests.filter((u) => u.includes("organic-idle.webp"))).toEqual([]);

    await page.getByLabel("Permitir animaciones pesadas").check();
    await expect(preview(page)).toHaveAttribute("src", /organic-idle\.webp/);
    await expect(page.getByTestId("xiaomo-heavy-note")).toHaveCount(0);

    // Sin alternativa CSS (ink-transform): queda la pose estática.
    await page.getByLabel("Permitir animaciones pesadas").uncheck();
    await page.locator(CONFIG).nth(1).selectOption("ink-transform");
    await expect(preview(page)).not.toHaveAttribute("src", /\/motion\/webp\//);
    await expect(state(page)).toHaveText("Estática");
  });

  test("tamaños: SVG bajo 48 px, WebP 256 / 512 según tamaño, sin deformar", async ({ page }) => {
    await openLab(page);
    const expected: Record<number, string> = { 16: "SVG", 24: "SVG", 32: "SVG", 48: "WebP 256", 64: "WebP 256", 96: "WebP 256", 128: "WebP 256", 192: "WebP 512", 256: "WebP 512", 512: "WebP 512" };
    for (const [size, kind] of Object.entries(expected)) {
      await expect(page.getByTestId(`size-${size}-kind`), `${size} px`).toHaveText(kind);
      await expect(page.getByTestId(`size-${size}`), `${size} px`).not.toContainText("Deformado");
    }
  });

  test("tema: claro y oscuro, halo solo en oscuro y variantes SVG", async ({ page }, testInfo) => {
    await openLab(page);
    const filter = () => preview(page).evaluate((i) => getComputedStyle(i).filter);
    expect(await filter()).toBe("none");
    await page.getByRole("button", { name: "Oscuro", exact: true }).click();
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains("dark"))).toBe(true);
    await expect.poll(filter).toContain("drop-shadow");
    await page.locator(CONFIG).nth(2).selectOption("24");
    await expect(preview(page)).toHaveAttribute("src", /xiaomo-dark\.svg/);
    await page.locator(CONFIG).nth(2).selectOption("16");
    await expect(preview(page)).toHaveAttribute("src", /favicon-dark\.svg/);
    await page.locator(CONFIG).nth(2).selectOption("128");
    await testInfo.attach("oscuro", { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
    await page.getByRole("button", { name: "Claro", exact: true }).click();
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains("dark"))).toBe(false);
    await expect.poll(filter).toBe("none");
    await testInfo.attach("claro", { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
  });

  test("imagen rota: hueco con texto accesible, sin ícono roto; solo fallan las rutas de prueba", async ({ page }) => {
    const { notFound, logs } = await openLab(page);
    const fail = page.getByTestId("xiaomo-fail");
    // Las imágenes son lazy: hasta que la sección no está a la vista no cargan, ni fallan.
    await fail.scrollIntoViewIfNeeded();
    await expect(fail.locator("span[role=img]")).toHaveCount(2);
    await expect(fail.locator("img")).toHaveCount(0);
    expect(notFound.length).toBeGreaterThan(0);
    expect(notFound.filter((u) => !u.includes("/no-existe/"))).toEqual([]);
    expect(logs.filter(noise)).toEqual([]);
  });

  test("rendimiento: todos los recursos existen y se mide lo cargado", async ({ page }) => {
    await openLab(page);
    await page.getByRole("button", { name: "Verificar recursos" }).click();
    const result = page.getByTestId("xiaomo-perf-result");
    await expect(result).toContainText("existen");
    await expect(result).not.toContainText("Faltan");
    await page.getByRole("button", { name: "Medir lo cargado" }).click();
    await expect(page.getByTestId("xiaomo-perf-loaded")).toContainText("recursos de Xiaomo");
  });

  test("accesibilidad: alt en imágenes, nombre en botones, etiquetas y regiones con scroll", async ({ page }) => {
    await openLab(page);
    const report = await page.evaluate(() => {
      const bad: string[] = [];
      document.querySelectorAll("img").forEach((i) => { if (!i.hasAttribute("alt")) bad.push(`img sin alt: ${i.getAttribute("src")}`); });
      document.querySelectorAll("button").forEach((b) => { if (!(b.textContent ?? "").trim() && !b.getAttribute("aria-label")) bad.push("botón sin nombre"); });
      document.querySelectorAll("select, input").forEach((el) => { if (!(el as HTMLInputElement).labels?.length && !el.getAttribute("aria-label")) bad.push(`control sin etiqueta: ${el.tagName}`); });
      document.querySelectorAll<HTMLElement>("main *").forEach((el) => {
        const style = getComputedStyle(el);
        if ((style.overflowX === "auto" || style.overflowX === "scroll") && el.scrollWidth > el.clientWidth && el.tabIndex < 0) bad.push(`región con scroll sin foco: ${el.tagName}.${el.className}`);
      });
      return bad;
    });
    expect(report).toEqual([]);
  });

  for (const [name, width] of [["móvil", 375], ["tableta", 768], ["escritorio", 1280]] as const) {
    test(`responsive ${name} (${width} px): sin desborde horizontal`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openLab(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    });
  }
});

test.describe("Xiaomo Lab con movimiento reducido del sistema", () => {
  test.use({ reducedMotion: "reduce" });

  test("sin movimiento, sin descargar WebP animados, y el lab lo detecta", async ({ page }) => {
    const { requests } = await openLab(page);
    await expect(page.locator("img[data-motion]")).toHaveCount(0);
    const card = page.getByTestId("anim-blink");
    await card.getByRole("button", { name: /Reproducir/ }).click();
    await expect(card.locator("img")).not.toHaveAttribute("src", /\/motion\/webp\//);
    expect(animated(requests)).toEqual([]);
    await page.locator(CONFIG).nth(1).selectOption("jump");
    await expect(state(page)).toHaveText("Movimiento reducido (preferencia del sistema)");
    await expect(page.locator("fieldset", { hasText: "Preferencia del sistema" })).toContainText(": sí");
  });
});
