// Guarda la sesión de una cuenta para los recorridos automáticos
// (tests/flows). Abre un navegador en el login: la contraseña la escribe la
// persona, nunca pasa por este script ni por el chat. Al entrar, guarda las
// cookies en tests/.auth/<nombre>.json (fuera de git: es una llave).
// Requiere `npm run dev` en marcha. Uso:
//   npm run test:sesion -- admin
//   npm run test:sesion -- laoshi
//   npm run test:sesion -- alumno   (cuenta de alumno: para capturar sus pantallas)
// Base de desarrollo (servidor `npm run dev:base-dev`, puerto 3001):
//   npm run test:sesion:dev admin   (o laoshi)
// La sesión va a tests/.auth-dev/ y no pisa la de producción. Ojo: en
// PowerShell, `npm run x -- admin --dev` no llega con --dev (se come el --).
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

// El nombre puede ir antes o después de --dev (test:sesion:dev lo pone primero).
const name = process.argv.slice(2).find((a) => !a.startsWith("--"));
const dev = process.argv.includes("--dev");
const dir = dev ? "tests/.auth-dev" : "tests/.auth";
if (!["admin", "laoshi", "alumno"].includes(name)) {
  console.error("Uso: npm run test:sesion admin   (o laoshi o alumno; base de desarrollo: npm run test:sesion:dev admin)");
  process.exit(1);
}
const base = `http://localhost:${process.env.PLAYWRIGHT_PORT ?? (dev ? "3001" : "3000")}`;

const browser = await chromium.launch({ headless: false });
const context = await browser.newContext();
const page = await context.newPage();
await page.goto(`${base}/es/login`);
console.log(`Base ${dev ? "de DESARROLLO" : "de PRODUCCIÓN"} · ${base}`);
console.log(`Inicia sesión con la cuenta "${name}" en la ventana que se abrió (tienes 5 minutos).`);

// Con la clave correcta, el login lleva fuera de /login (el admin a /admin; la
// docente a su inicio, cuya ruta ha cambiado: no se fija cuál).
await page.waitForURL((u) => !u.pathname.endsWith("/login"), { timeout: 5 * 60_000 });
console.log("Sesión iniciada: compruebo el rol en /admin…");

// Comprueba que la cuenta es la que se pidió: el admin ve «Base común»; a
// cualquier otra cuenta /admin la saca de /admin. Se espera a una de las dos
// cosas (la primera carga en desarrollo puede tardar).
await page.goto(`${base}/es/admin`);
const isAdmin = await Promise.race([
  page.getByRole("heading", { name: "Base común" }).waitFor({ timeout: 120_000 }).then(() => true),
  page.waitForURL((u) => !u.pathname.includes("/admin"), { timeout: 120_000 }).then(() => false),
]);
// El alumno entra en su espacio (/estudiante) y no en /admin: se comprueba que /estudiante
// no lo devuelva a otra parte (la docente y el admin no tienen ese espacio).
let esAlumno = false;
if (name === "alumno" && !isAdmin) {
  await page.goto(`${base}/es/estudiante/perfil`, { waitUntil: "networkidle", timeout: 120_000 }).catch(() => {});
  esAlumno = new URL(page.url()).pathname.includes("/estudiante");
}
if (name === "alumno" ? !esAlumno : (name === "admin") !== isAdmin) {
  console.error(
    name === "alumno"
      ? "Esa cuenta no es de alumno (no entra a /estudiante). No se guardó nada."
      : name === "admin"
        ? "Esa cuenta no es admin. No se guardó nada."
        : "Esa cuenta es admin; para laoshi usa la cuenta de la profesora. No se guardó nada.",
  );
  await browser.close();
  process.exit(1);
}

mkdirSync(dir, { recursive: true });
await context.storageState({ path: `${dir}/${name}.json` });
console.log(`Sesión guardada en ${dir}/${name}.json`);
await browser.close();
