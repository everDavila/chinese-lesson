// Lee una clase de «Tu clase de hoy» como la miraría un profesor: hasta dónde llegó, qué falló, dónde se demoró y qué
// bloques no respondió. SOLO LEE. No imprime correos, ids ni nombres; tampoco lo guarda en ningún archivo.
// Uso: CORREO=<correo del alumno> node --env-file=.env.local --experimental-strip-types --no-warnings scripts/leer-clase.mjs [AAAA-MM-DD]
// Sin CORREO, la última clase de cualquier alumno, y solo en la base de desarrollo (para probarlo).
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { BLOCK_TITLE, blockMinutes, firstAnswers } from "../src/lib/class-plan.ts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const day = process.argv[2];
const email = process.env.CORREO;
let student = null;
if (email) {
  for (let page = 1; !student; page++) {
    const { users } = must(await db.auth.admin.listUsers({ page, perPage: 200 }));
    student = users.find((u) => u.email === email)?.id;
    if (users.length < 200) break;
  }
  if (!student) throw new Error("No hay un alumno con ese correo.");
} else {
  const dev = readFileSync(".env.dev.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
  if (url !== dev) throw new Error("Falta CORREO: sin él solo se lee la base de desarrollo.");
}
let query = db.from("student_classes").select("*").order("created_at", { ascending: false }).limit(1);
if (student) query = query.eq("student_id", student);
if (day) query = query.eq("day", day);
const [cls] = must(await query);
if (!cls) { console.log(`Sin clases${day ? ` el ${day}` : ""}.`); process.exit(0); }

// Los intentos de la tarjeta no llevan el id de la clase: se toman por hora, con el margen del reloj del celular.
const until = new Date(Date.parse(cls.finished_at ?? new Date().toISOString()) + 600_000).toISOString();
const [answers, events] = await Promise.all([
  db.from("student_answers").select("exercise, sense_id, item, hit, error_kind, chosen, expected, ms_total, at").eq("class_id", cls.id).order("at").limit(1000).then(must),
  db.from("student_events").select("sense_id, outcome, rating, at").eq("student_id", cls.student_id).eq("exercise", "card").gte("at", new Date(Date.parse(cls.created_at) - 600_000).toISOString()).lte("at", until).order("at").limit(1000).then(must),
]);
const cards = events.filter((e) => e.rating !== null || e.outcome === "known");
const ids = [...new Set([...answers, ...cards].flatMap((r) => r.sense_id ?? []))];
const words = new Map();
for (let i = 0; i < ids.length; i += 100) for (const s of must(await db.from("senses").select("id, meaning_es, words(hanzi)").in("id", ids.slice(i, i + 100)))) words.set(s.id, `${s.words.hanzi} (${s.meaning_es ?? "?"})`);
const word = (id) => words.get(id) ?? "—";
const seconds = (ms) => `${Math.round(ms / 1000)} s`;
const time = (iso) => new Date(iso).toLocaleTimeString("es-PE", { timeZone: "America/Lima", hour: "2-digit", minute: "2-digit" });
const median = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];

const { blocks, minutes, note } = cls.plan;
console.log(`Clase del ${cls.day}, de ${minutes} min. Empezó ${time(cls.created_at)}${cls.finished_at ? `, terminó ${time(cls.finished_at)}` : ""}. Activo: ${Math.round(cls.active_ms / 60_000)} min.`);
console.log(cls.finished_at ? "Terminada." : `SIN TERMINAR: se quedó en ${BLOCK_TITLE[blocks[cls.block]?.kind] ?? "el cierre"} (${cls.block + 1} de ${blocks.length}).`);
console.log(note, "\n");

const NAME = { fallos: "elegir", frase: "corregir" };
const first = firstAnswers(answers.map((a) => ({ ...a, senseId: a.sense_id })));
blocks.forEach((b, i) => {
  const state = i < cls.block || cls.finished_at ? "hecho" : i === cls.block ? "aquí se quedó" : "no llegó";
  const mine = first.filter((a) => a.exercise === (NAME[b.kind] ?? b.kind));
  let detail = "";
  if (b.kind === "repaso") {
    const seen = cards.filter((c) => b.senses?.includes(c.sense_id));
    const n = (r) => seen.filter((c) => c.rating === r).length;
    detail = `${new Set(seen.map((c) => c.sense_id)).size} de ${b.size} repasadas · Otra vez ${n(1)}, Me costó ${n(2)}, Bien ${n(3)}, Fácil ${n(4)}, Ya la sé ${seen.filter((c) => c.outcome === "known").length}`;
  } else if (mine.length) {
    const ms = mine.flatMap((a) => (a.ms_total ? [a.ms_total] : []));
    detail = `${mine.filter((a) => a.hit).length} de ${mine.length}${b.size > mine.length ? ` (traía ${b.size})` : ""}${ms.length ? ` · ${seconds(median(ms))} por respuesta, la más lenta ${seconds(Math.max(...ms))}` : ""}`;
  } else if (state === "hecho") detail = b.kind === "nuevas" || b.kind === "escribir" ? `${b.size} palabras, no se corrige` : "SIN RESPUESTAS: lo saltó o no había nada";
  console.log(`${String(i + 1).padStart(2)}. ${BLOCK_TITLE[b.kind].padEnd(16)} ${state.padEnd(14)} ~${blockMinutes(b)} min previstos  ${detail}`);
});

const missed = first.filter((a) => !a.hit && a.exercise !== "comprobar");
const by = new Map();
for (const a of missed) by.set(a.sense_id ?? a.item, [...(by.get(a.sense_id ?? a.item) ?? []), a]);
if (by.size) console.log("\nFalló a la primera (más veces primero):");
for (const [id, list] of [...by].sort((a, b) => b[1].length - a[1].length)) console.log(`  ${word(id)}: ${list.map((a) => `${a.exercise}${a.error_kind ? ` [${a.error_kind}]` : ""}${a.chosen ? ` puso ${a.chosen}` : ""}${a.expected ? `, era ${a.expected}` : ""}`).join(" | ")}`);

const again = cards.filter((c) => c.rating === 1 || c.rating === 2);
if (again.length) console.log(`\nLe costaron en la tarjeta: ${[...new Set(again.map((c) => word(c.sense_id)))].join(", ")}`);

// Un hueco largo entre respuestas suele ser una traba, una pantalla que no cargó o una interrupción.
const stamps = [...answers, ...cards].map((r) => ({ at: Date.parse(r.at), what: r.exercise ?? "tarjeta" })).sort((a, b) => a.at - b.at);
const gaps = stamps.slice(1).map((s, i) => ({ ms: s.at - stamps[i].at, from: stamps[i], to: s })).filter((g) => g.ms > 90_000).sort((a, b) => b.ms - a.ms).slice(0, 5);
if (gaps.length) console.log("\nPausas de más de minuto y medio:");
for (const g of gaps) console.log(`  ${time(new Date(g.from.at).toISOString())}: ${Math.round(g.ms / 60_000 * 10) / 10} min, entre ${g.from.what} y ${g.to.what}`);
