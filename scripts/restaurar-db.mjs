// Restaura un respaldo de backup-db.mjs en una base, tabla por tabla, padres
// primero. Hace upsert por llave primaria: devuelve las filas borradas o
// cambiadas a como estaban, pero NO borra las filas creadas después del
// respaldo. Uso:
//   node --env-file=.env.dev.local scripts/restaurar-db.mjs backups/<archivo>.json
// Opciones:
//   --produccion   necesaria si la base de destino es la de producción.
//   --otra-base    necesaria si el respaldo es de otra base (p. ej. producción → dev).
//   --solo=a,b     restaura solo esas tablas.
//   --simular      no escribe: dice qué haría.
// Las cuentas de Auth no se recrean (el respaldo no trae contraseñas): si faltan
// en el destino, lo dice y para, porque profiles y lo del alumno dependen de ellas.
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { llavesPrimarias } from "./lib/tablas-db.mjs";

const PROD = "lkcqvqzbjyuazpwaeiqq";
const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const flag = (f) => args.includes(f);
const solo = args.find((a) => a.startsWith("--solo="))?.slice(7).split(",");
if (!file) {
  console.error("Uso: node --env-file=.env.dev.local scripts/restaurar-db.mjs backups/<archivo>.json [--simular]");
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const destino = new URL(url).hostname.split(".")[0];
const dump = JSON.parse(readFileSync(file, "utf8"));
if (destino === PROD && !flag("--produccion")) {
  console.error("El destino es PRODUCCIÓN. Si de verdad es lo que quieres, añade --produccion.");
  process.exit(1);
}
if (dump.base && dump.base !== destino && !flag("--otra-base")) {
  console.error(`El respaldo es de ${dump.base} y el destino es ${destino}. Añade --otra-base si es a propósito.`);
  process.exit(1);
}
if (!dump.order) {
  console.error("Respaldo antiguo (sin orden de tablas): restáuralo a mano o rehaz el respaldo.");
  process.exit(1);
}
const simular = flag("--simular");
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
console.log(`${simular ? "SIMULACIÓN · " : ""}Respaldo ${dump.takenAt} (${dump.base}) → ${destino === PROD ? "PRODUCCIÓN" : destino}`);

// Cuentas: deben existir todas las del respaldo.
const existentes = new Set();
for (let page = 1; ; page++) {
  const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) throw error;
  data.users.forEach((u) => existentes.add(u.id));
  if (data.users.length < 1000) break;
}
const sinCuenta = (dump.auth_users ?? []).filter((u) => !existentes.has(u.id)).length;
if (sinCuenta) {
  console.error(`Faltan ${sinCuenta} cuentas de Auth en el destino: créalas antes (db:crear-usuario) o restaura con --solo= las tablas que no dependen de ellas.`);
  if (!solo) process.exit(1);
}

// Tablas con id «generated always»: PostgREST no puede escribir el id.
const IDENTIDAD = { word_levels: "standard,source_order", revisions: null };
const pks = await llavesPrimarias(url, process.env.SUPABASE_SECRET_KEY, dump.order);

async function insertarSiFalta(table, rows, motivo) {
  let nuevas = 0;
  for (const row of rows) {
    const filtro = Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null && typeof v !== "object"));
    const { count, error } = await db.from(table).select("*", { count: "exact", head: true }).match(filtro);
    if (error) { console.error(`Fallo en ${table}:`, error.message); process.exit(1); }
    if (count) continue;
    nuevas++;
    if (simular) continue;
    const { error: e2 } = await db.from(table).insert(row);
    if (e2) { console.error(`Fallo en ${table}:`, e2.message); process.exit(1); }
  }
  console.log(`${table}: ${motivo}; ${nuevas} de ${rows.length} filas faltaban${simular ? " (simulado)" : " y se insertaron"}`);
}

for (const table of dump.order) {
  if (solo && !solo.includes(table)) continue;
  let rows = dump.tables[table] ?? [];
  if (!rows.length) { console.log(`${table}: vacía en el respaldo`); continue; }
  // Sin llave primaria (p. ej. teacher_pins): se insertan solo las filas que
  // no estén ya, idénticas en todas sus columnas. Son tablas pequeñas.
  if (!pks[table]?.length && !(table in IDENTIDAD)) {
    await insertarSiFalta(table, rows, "sin llave primaria");
    continue;
  }
  let onConflict;
  if (table in IDENTIDAD) {
    rows = rows.map((r) => { const c = { ...r }; delete c.id; return c; });
    onConflict = IDENTIDAD[table];
    // Una fila con nulo en la llave natural no choca con nada en el upsert y
    // se duplicaría: va fila a fila (word_levels tiene 20 sin source_order).
    if (onConflict) {
      const cols = onConflict.split(",");
      const conNulo = rows.filter((r) => cols.some((c) => r[c] == null));
      rows = rows.filter((r) => !conNulo.includes(r));
      if (conNulo.length) await insertarSiFalta(table, conNulo, "nulo en la llave natural");
    }
    if (!onConflict) {
      const { count } = await db.from(table).select("*", { count: "exact", head: true });
      if (count) { console.log(`${table}: el destino ya tiene ${count} filas y no hay llave natural; se omite`); continue; }
    }
  }
  if (simular) { console.log(`${table}: ${rows.length} filas (simulado)`); continue; }
  for (let i = 0; i < rows.length; i += 500) {
    const lote = rows.slice(i, i + 500);
    const q = onConflict === null ? db.from(table).insert(lote) : db.from(table).upsert(lote, onConflict ? { onConflict } : undefined);
    const { error } = await q;
    if (error) {
      console.error(`Fallo en ${table} (filas ${i}–${i + lote.length - 1}):`, error.message);
      process.exit(1);
    }
  }
  console.log(`${table}: ${rows.length} filas restauradas`);
}
console.log("Listo.");
