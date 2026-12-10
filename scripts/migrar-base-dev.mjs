// Aplica las migraciones pendientes SOLO a la base de desarrollo (hanzi-dev), con la clave de
// .env.dev.local. Nunca toca producción (esa va por `npm run db:migrate`, tras respaldo).
// Uso: node scripts/migrar-base-dev.mjs
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

if (!existsSync(".env.dev.local")) {
  console.error("Falta .env.dev.local: primero npm run db:dev:crear.");
  process.exit(1);
}
const vars = Object.fromEntries(
  readFileSync(".env.dev.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()]),
);
const ref = vars.SUPABASE_PROJECT_REF;
const password = vars.SUPABASE_DB_PASSWORD;
if (!ref || !password) {
  console.error("Faltan SUPABASE_PROJECT_REF o SUPABASE_DB_PASSWORD en .env.dev.local.");
  process.exit(1);
}
const mask = (t) => t.replaceAll(password, "<password>");
const quote = (a) => `"${String(a).replaceAll('"', '\\"')}"`;
const args = ["--yes", "supabase@2", "db", "push", "--project-ref", ref, "--password", password, "--include-all", "--yes"].map(quote);
console.log(`Base de desarrollo: ${ref}`);
const child = spawn("npx", args, { shell: true });
child.stdout.on("data", (d) => process.stdout.write(mask(d.toString())));
child.stderr.on("data", (d) => process.stderr.write(mask(d.toString())));
child.on("exit", (code) => process.exit(code ?? 1));
