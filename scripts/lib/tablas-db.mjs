// Tablas públicas de la base y su orden por llaves foráneas, para respaldar y
// restaurar sin pg_dump. Lo usan backup-db.mjs y restaurar-db.mjs.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

// Toda tabla creada por las migraciones, en el orden en que aparecen. Las
// temporales (`create temp table`) no cuentan: no casan con la expresión.
export function tablasDeMigraciones(dir = "supabase/migrations") {
  const tablas = [];
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    const sql = readFileSync(path.join(dir, f), "utf8");
    for (const m of sql.matchAll(/^\s*create\s+(?:unlogged\s+)?table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?(\w+)\s*\(/gim))
      if (!tablas.includes(m[1])) tablas.push(m[1]);
    for (const m of sql.matchAll(/^\s*drop\s+table\s+(?:if\s+exists\s+)?(?:public\.)?(\w+)/gim)) {
      const i = tablas.indexOf(m[1]);
      if (i >= 0) tablas.splice(i, 1);
    }
  }
  return tablas;
}

// El OpenAPI de PostgREST: tablas, columnas, llaves primarias y foráneas.
async function definiciones(url, key) {
  const res = await fetch(`${url}/rest/v1/`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
  if (!res.ok) throw new Error(`OpenAPI de PostgREST: HTTP ${res.status}`);
  return (await res.json()).definitions ?? {};
}

// Columnas de llave primaria de cada tabla («Note: This is a Primary Key.<pk/>»).
// Una tabla sin llave primaria devuelve [].
export async function llavesPrimarias(url, key, tablas) {
  const defs = await definiciones(url, key);
  return Object.fromEntries(tablas.map((t) => [t,
    Object.entries(defs[t]?.properties ?? {}).filter(([, c]) => (c.description ?? "").includes("<pk/>")).map(([n]) => n)]));
}

// Cada columna con llave foránea trae en su descripción «Note: This is a
// Foreign Key to `tabla.columna`.». Devuelve las tablas ordenadas con los
// padres primero (las autorreferencias se ignoran). Una tabla de las
// migraciones que la base aún no tiene (migración sin aplicar: lo normal al
// respaldar antes de migrar) se avisa y se deja fuera.
export async function ordenPorLlaves(url, key, todas) {
  const defs = await definiciones(url, key);
  const faltan = todas.filter((t) => !defs[t]);
  if (faltan.length) console.log(`Aviso: la base aún no tiene ${faltan.join(", ")} (migración sin aplicar); no se respalda.`);
  const tablas = todas.filter((t) => defs[t]);

  const padres = new Map(tablas.map((t) => [t, new Set()]));
  for (const t of tablas)
    for (const col of Object.values(defs[t].properties ?? {}))
      for (const m of (col.description ?? "").matchAll(/Foreign Key to `(\w+)\.\w+`/g))
        if (m[1] !== t && padres.has(m[1])) padres.get(t).add(m[1]);

  const orden = [];
  const visitando = new Set();
  const visita = (t) => {
    if (orden.includes(t)) return;
    if (visitando.has(t)) throw new Error(`Ciclo de llaves foráneas en ${t}`);
    visitando.add(t);
    for (const p of padres.get(t)) visita(p);
    visitando.delete(t);
    orden.push(t);
  };
  tablas.forEach(visita);
  return orden;
}
