// Recorrido del piloto de Gramática con IA contra la base de desarrollo (servidor con
// `DEV_PORT=<puerto> node scripts/dev-base-dev.mjs`). Usa las sesiones de tests/.auth-dev.
// 0) la admin borra la frase si ya estaba (prueba «Borrar» y deja el caché limpio: la IA vuelve a
// revisarla); 1) el alumno marca «¿No estás de acuerdo?»; 2) la admin ve la frase marcada en la
// revisión y la corrige; 3) el alumno recibe la corrección («Revisada por el equipo»); 4) el alumno
// no entra a la revisión. Uso: node tests/scripts/recorrido-gramatica-ia.mjs [puerto] [carpeta de sesiones] [carpeta de capturas]
import { chromium } from "playwright";

const [port = "3018", auth = "tests/.auth-dev", shots = ""] = process.argv.slice(2);
const base = `http://localhost:${port}/es`;
const TEXT = "我去想中国";
const browser = await chromium.launch();
const fail = (m) => { console.log("✗", m); process.exitCode = 1; };
const okay = (m) => console.log("✓", m);

const open = async (who) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState: `${auth}/${who}.json` });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return { ctx, page, errors };
};
const revisar = async (page) => {
  await page.goto(`${base}/lab/gramatica`, { waitUntil: "networkidle" });
  await page.getByLabel("Tu frase en chino").fill(TEXT);
  await page.getByRole("button", { name: "Revisar", exact: true }).click();
  await page.getByText("Revisando tu frase").waitFor({ state: "detached", timeout: 15000 }).catch(() => {});
  return page.locator("[aria-live=polite]").first();
};

// 0) La admin borra la frase si ya estaba guardada.
{
  const { ctx, page } = await open("admin");
  await page.goto(`${base}/lab/gramatica/revision`, { waitUntil: "networkidle" });
  const row = page.locator("li").filter({ hasText: TEXT }).first();
  if (await row.count()) {
    await row.getByRole("button", { name: "Borrar" }).click();
    await row.getByRole("button", { name: "Sí, borrar" }).click();
    await page.locator("li").filter({ hasText: TEXT }).waitFor({ state: "detached", timeout: 10000 }).then(() => okay("la admin borra la frase guardada"), () => fail("no se borró"));
  } else console.log("· la frase no estaba guardada");
  await ctx.close();
}

// 1) El alumno no está de acuerdo.
{
  const { ctx, page, errors } = await open("alumno");
  const res = await revisar(page);
  const t = await res.innerText();
  t.includes("Revisa esto") ? okay("el alumno ve «Revisa esto»") : fail(`veredicto inesperado: ${t}`);
  await page.getByRole("button", { name: "¿No estás de acuerdo?" }).click();
  (await page.getByText("Gracias: la revisaremos.").isVisible()) ? okay("«¿No estás de acuerdo?» responde") : fail("sin confirmación del desacuerdo");
  // La lista de revisión no es para el alumno.
  await page.goto(`${base}/lab/gramatica/revision`, { waitUntil: "networkidle" });
  new URL(page.url()).pathname.includes("/revision") ? fail(`el alumno entró a la revisión: ${page.url()}`) : okay("el alumno no entra a la revisión (redirige)");
  if (errors.length) fail(`errores de página: ${errors.join(" | ")}`);
  await ctx.close();
}

// 2) La admin la ve marcada y la corrige.
{
  const { ctx, page, errors } = await open("admin");
  await page.goto(`${base}/lab/gramatica/revision`, { waitUntil: "networkidle" });
  const row = page.locator("li").filter({ hasText: TEXT }).first();
  (await row.getByText("Marcada por un alumno").isVisible()) ? okay("la admin ve la frase marcada por el alumno") : fail("la frase no aparece marcada");
  if (shots) await page.screenshot({ path: `${shots}/13-gramatica-ia-revision-claro-despues.png` });
  await row.getByRole("button", { name: "Corregir" }).click();
  await row.getByLabel("Explicación para el alumno").fill("El orden está mal: 想 va antes del verbo. Di 我想去中国。");
  await row.getByRole("button", { name: "Guardar" }).click();
  await row.getByText("Corregida").waitFor({ timeout: 10000 }).then(() => okay("la admin corrige y queda «Corregida»"), () => fail("no quedó corregida"));
  if (errors.length) fail(`errores de página: ${errors.join(" | ")}`);
  await ctx.close();
}

// 3) El alumno recibe la corrección del equipo.
{
  const { ctx, page } = await open("alumno");
  const t = await (await revisar(page)).innerText();
  t.includes("Revisada por el equipo") && t.includes("想 va antes del verbo") ? okay("el alumno recibe la corrección del equipo") : fail(`sin la corrección: ${t}`);
  await ctx.close();
}
await browser.close();
