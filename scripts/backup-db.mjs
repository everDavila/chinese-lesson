// Exporta TODAS las tablas públicas a un JSON con fecha y hora, por si hay que
// volver atrás tras aplicar migraciones. Uso:
//   node --env-file=.env.local scripts/backup-db.mjs        (producción)
//   node --env-file=.env.dev.local scripts/backup-db.mjs    (hanzi-dev)
// Restaurar: scripts/restaurar-db.mjs.
//
// La lista de tablas sale de las migraciones (todo `create table` de
// supabase/migrations), así una tabla nueva entra sola en el respaldo. El orden
// sale de las llaves foráneas que publica PostgREST: primero los padres, para
// que la restauración pueda insertar en ese orden.
//
// También guarda las cuentas de Auth (id, correo, metadatos, fechas; sin
// contraseñas, que la API no entrega). NO respalda Storage (los mp3 de audio se
// regeneran desde audios_voz) ni el esquema (está en las migraciones).
// No imprime correos ni identificadores de usuario.
import { createClient } from "@supabase/supabase-js";
import { writeFileSync, mkdirSync } from "node:fs";
import { tablasDeMigraciones, ordenPorLlaves } from "./lib/tablas-db.mjs";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
const db = createClient(url, key, { auth: { persistSession: false } });

const tablas = await ordenPorLlaves(url, key, tablasDeMigraciones());
const dump = { takenAt: new Date().toISOString(), base: new URL(url).hostname.split(".")[0], order: [], tables: {} };

for (const table of tablas) {
  const rows = [];
  // Supabase capa las lecturas en 1000 filas: se pagina con range.
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select("*").range(from, from + 999);
    if (error) {
      console.error(`Fallo en ${table}:`, error.message);
      process.exit(1);
    }
    rows.push(...data);
    if (data.length < 1000) break;
  }
  dump.order.push(table);
  dump.tables[table] = rows;
  console.log(`${table}: ${rows.length} filas`);
}

// Cuentas de Auth: sin ellas, profiles y todo lo del alumno no se puede restaurar.
const users = [];
for (let page = 1; ; page++) {
  const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) {
    console.error("Fallo al leer las cuentas de Auth:", error.message);
    process.exit(1);
  }
  users.push(
    ...data.users.map((u) => ({
      id: u.id, email: u.email, created_at: u.created_at, email_confirmed_at: u.email_confirmed_at,
      user_metadata: u.user_metadata, app_metadata: u.app_metadata,
    })),
  );
  if (data.users.length < 1000) break;
}
dump.auth_users = users;
console.log(`auth.users: ${users.length} cuentas (sin contraseñas)`);

mkdirSync("backups", { recursive: true });
// Con hora: dos respaldos el mismo día no se pisan.
const file = `backups/supabase-${dump.base === "lkcqvqzbjyuazpwaeiqq" ? "" : "dev-"}${new Date().toISOString().slice(0, 16).replace(":", "")}.json`;
writeFileSync(file, JSON.stringify(dump, null, 2), "utf8");
console.log(`${tablas.length} tablas. Guardado en`, file);
