// Aplica todas las migraciones de supabase/migrations en un Postgres en
// memoria (PGlite) y comprueba los permisos clave, sin tocar Supabase.
// Simula lo mínimo de Supabase: esquema auth, auth.uid() y el rol
// authenticated. Uso:
//   npm run test:db [-- migracion-extra.sql …]
// Los archivos extra se aplican antes de las migraciones de esta rama cuya
// fecha sea posterior (sirve para probar contra la migración de otra rama).
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
const db = new PGlite();
const run = async (label, sql) => {
  try {
    await db.exec(sql);
    console.log(`✓ ${label}`);
  } catch (e) {
    console.log(`✗ ${label}: ${e.message}`);
    process.exit(1);
  }
};

await run("simulación de Supabase", `
  create role authenticated;
  create role anon;
  create role service_role;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  -- Storage: solo la tabla de buckets, para que pase la migración de audios.
  create schema storage;
  create table storage.buckets (id text primary key, name text not null, public boolean default false);
  grant usage on schema public, auth to authenticated;
  -- Como Supabase: toda función nueva de public es ejecutable por anon y
  -- authenticated salvo que la migración lo revoque explícitamente.
  alter default privileges in schema public grant execute on functions to anon, authenticated;
  grant execute on function auth.uid() to authenticated;
`);
const dir = "supabase/migrations";
const migrations = [
  ...readdirSync(dir).filter((f) => f.endsWith(".sql")).map((f) => ({ name: f, file: path.join(dir, f) })),
  ...process.argv.slice(2).map((f) => ({ name: path.basename(f), file: f })),
].sort((a, b) => a.name.localeCompare(b.name));
for (const m of migrations) await run(m.name, readFileSync(m.file, "utf8"));

// Datos: una admin, dos docentes, una palabra con su sentido.
const A = "00000000-0000-0000-0000-0000000000a1";
const T1 = "00000000-0000-0000-0000-0000000000b1";
const T2 = "00000000-0000-0000-0000-0000000000b2";
await run("datos de prueba", `
  insert into auth.users (id, email) values ('${A}','a@x'),('${T1}','t1@x'),('${T2}','t2@x');
  update profiles set role = 'admin' where id = '${A}';
  update profiles set role = 'teacher' where id in ('${T1}','${T2}');
  insert into words (id, hanzi, hsk_level) values ('00000000-0000-0000-0000-00000000aaaa','测试词',1);
  insert into senses (id, word_id, position, pinyin) values ('00000000-0000-0000-0000-00000000bbbb','00000000-0000-0000-0000-00000000aaaa',1,'cèshìcí');
  grant select, insert, update, delete on all tables in schema public to authenticated;
  grant execute on all functions in schema public to authenticated;
`);

// Ejecuta SQL como un usuario concreto, con RLS activa.
async function as(user, sql) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${user}', false);`);
  try {
    return await db.query(sql);
  } finally {
    await db.exec(`reset role;`);
  }
}
async function expectOk(label, user, sql) {
  try {
    const r = await as(user, sql);
    console.log(`✓ ${label}${r.rows?.length ? " → " + JSON.stringify(r.rows[0]) : ""}`);
    return r;
  } catch (e) {
    console.log(`✗ ${label}: ${e.message}`);
    process.exitCode = 1;
  }
}
async function expectFail(label, user, sql) {
  try {
    const r = await as(user, sql);
    const n = r.affectedRows ?? r.rows?.length ?? 0;
    if (n === 0) console.log(`✓ ${label} (0 filas, bloqueado por RLS)`);
    else { console.log(`✗ ${label}: debía fallar y afectó ${n} filas`); process.exitCode = 1; }
  } catch (e) {
    console.log(`✓ ${label} (rechazado: ${e.message.slice(0, 60)})`);
  }
}

console.log("\n— Permisos —");
await expectFail("docente NO edita la base común", T1, `update words set hsk_level = 2 where hanzi = '测试词'`);
await expectOk("admin SÍ edita la base común", A, `update words set hsk_level = 1 where hanzi = '测试词' returning hanzi`);

await expectOk("admin crea plantilla", A,
  `insert into collections (id, owner_id, title) values ('00000000-0000-0000-0000-0000000000c1', null, 'HSK 1') returning title`);
await expectOk("admin crea lección de plantilla", A,
  `insert into lessons (id, teacher_id, collection_id, title, position) values ('00000000-0000-0000-0000-0000000000d1', null, '00000000-0000-0000-0000-0000000000c1', 'Lección 1', 1) returning title`);
await expectOk("admin añade palabra a la plantilla", A,
  `insert into lesson_items (lesson_id, sense_id, position) values ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-00000000bbbb',1) returning position`);
await expectFail("docente NO crea plantillas", T1,
  `insert into collections (owner_id, title) values (null, 'pirata') returning id`);

await expectOk("docente ve la plantilla", T1, `select title from collections where owner_id is null`);
await expectOk("docente ve las lecciones de la plantilla", T1, `select title from lessons where collection_id = '00000000-0000-0000-0000-0000000000c1'`);
await expectFail("docente NO edita la plantilla", T1, `update collections set title = 'mía' where owner_id is null`);

const copia = await expectOk("docente copia la plantilla", T1, `select copy_collection('00000000-0000-0000-0000-0000000000c1') as id`);
const nueva = copia?.rows?.[0]?.id;
await expectOk("la copia tiene su lección y su palabra", T1,
  `select l.title, count(i.*) as items from lessons l join lesson_items i on i.lesson_id = l.id where l.collection_id = '${nueva}' group by l.title`);
await expectOk("docente renombra su copia", T1, `update collections set title = 'Mi HSK 1' where id = '${nueva}' returning title`);
await expectOk("la plantilla no cambia", T1, `select title from collections where id = '00000000-0000-0000-0000-0000000000c1'`);

await expectFail("otra docente NO ve la colección ajena", T2, `select * from collections where id = '${nueva}'`);
await expectFail("otra docente NO añade palabras a la lección ajena", T2,
  `insert into lesson_items (lesson_id, sense_id, position) select id, '00000000-0000-0000-0000-00000000bbbb', 9 from lessons where collection_id = '${nueva}'`);
await expectFail("docente NO mete su lección en colección ajena", T2,
  `insert into lessons (teacher_id, collection_id, title, position) values ('${T2}', '${nueva}', 'intrusa', 2) returning id`);



console.log("\n— Admin y docente (20261011021000) —");
const W = "00000000-0000-0000-0000-00000000aaaa";
const S = "00000000-0000-0000-0000-00000000bbbb";
await expectOk("plantillas HSK 1–3 creadas desde el temario", A,
  `select c.title, count(distinct l.id) as lecciones, count(i.*) as items from collections c
   left join lessons l on l.collection_id = c.id left join lesson_items i on i.lesson_id = l.id
   where c.owner_id is null and c.title in ('HSK 1','HSK 2','HSK 3') group by c.title order by c.title`);
await expectOk("el catálogo trae glosa inglesa", A,
  `select count(*) filter (where meaning_en is not null) as con_glosa, count(*) as total from senses where catalog_source_id = 'cti-hsk3-2026'`);

const payload = (sentences) => JSON.stringify({
  id: W, hsk_level: 1, status: "unreviewed",
  senses: [{ id: S, pinyin: "cèshìcí", category: "noun", meaning_es: "palabra de prueba", sentences }],
});
await expectOk("admin guarda la palabra con dos frases", A,
  `select save_word('${payload([{ zh: "这是测试词。", pinyin: "Zhè shì cèshìcí." }, { zh: "我有测试词。", pinyin: "Wǒ yǒu cèshìcí." }])}'::jsonb)`);
await expectFail("docente NO puede usar save_word", T1, `select save_word('${payload([])}'::jsonb)`);
const frases = await as(A, `select id, zh, position from sentences where sense_id = '${S}' order by position`);
const f2 = frases.rows[1];
// Frase maestra (2026-10-20): la estrella viaja con la frase al reordenar y
// solo puede haber una por sentido.
const f1 = frases.rows[0];
const both = (m1, m2, order = [f1, f2]) =>
  payload(order.map((f) => ({ id: f.id, zh: f.zh, pinyin: "x", is_master: f === f1 ? m1 : m2 })));
await expectOk("admin marca la segunda como maestra y la sube al primer lugar", A,
  `select save_word('${both(false, true, [f2, f1])}'::jsonb)`);
const m = await as(A, `select zh, position, is_master from sentences where sense_id = '${S}' order by position`);
const okMaster = m.rows[0].zh === f2.zh && m.rows[0].is_master && !m.rows[1].is_master;
console.log(`${okMaster ? "✓" : "✗"} la maestra queda primera y es la única → ${JSON.stringify(m.rows)}`);
if (!okMaster) process.exitCode = 1;
await expectOk("cambiar la estrella a la otra frase no choca con el índice único", A,
  `select save_word('${both(true, false)}'::jsonb)`);
await expectFail("no puede haber dos maestras en un sentido", A,
  `update sentences set is_master = true where sense_id = '${S}' returning id`);
await expectOk("admin reordena y borra frases al guardar", A,
  `select save_word('${payload([{ id: f2.id, zh: f2.zh, pinyin: "Wǒ yǒu cèshìcí." }])}'::jsonb)`);
await expectOk("queda solo la segunda, en posición 1", A,
  `select zh, position from sentences where sense_id = '${S}'`);
await expectOk("publicar marca sentidos y frases como revisados", A,
  `select set_word_status('${W}', 'reviewed')`);
await expectOk("…y la frase queda revisada", A, `select status from sentences where sense_id = '${S}'`);

const ej = await expectOk("docente crea una copia editada de una original", T1,
  `insert into teacher_examples (teacher_id, sense_id, zh, pinyin, based_on_sentence_id)
   values ('${T1}', '${S}', '我也有测试词。', 'Wǒ yě yǒu cèshìcí.', '${f2.id}') returning id`);
const ejId = ej?.rows?.[0]?.id;
await expectFail("otra docente NO ve la frase ajena", T2, `select * from teacher_examples where id = '${ejId}'`);
await expectOk("docente oculta una original en sus clases", T1,
  `insert into teacher_hidden_sentences (sentence_id) values ('${f2.id}') returning teacher_id`);
await expectFail("otra docente NO ve lo que oculta la primera", T2, `select * from teacher_hidden_sentences`);
await expectOk("docente sugiere su frase", T1,
  `update teacher_examples set status = 'submitted' where id = '${ejId}' returning status`);
await expectFail("docente NO acepta su propia sugerencia", T1, `select accept_teacher_example('${ejId}', true)`);
await expectOk("admin ve el nombre de quien sugiere", A,
  `select p.display_name from teacher_examples e join profiles p on p.id = e.teacher_id where e.id = '${ejId}'`);
await expectOk("admin acepta reemplazando la original", A, `select accept_teacher_example('${ejId}', true) as id`);
await expectOk("la original cambió y quedó en el historial", A,
  `select s.zh, s.status, r.old_value from sentences s join revisions r on r.entity_id = s.id where s.id = '${f2.id}'`);
await expectFail("docente NO edita una frase ya aceptada", T1,
  `update teacher_examples set zh = 'otra' where id = '${ejId}' returning id`);

const ej2 = await as(T1, `insert into teacher_examples (teacher_id, sense_id, zh, pinyin, status) values ('${T1}', '${S}', '测试词很好。', 'Cèshìcí hěn hǎo.', 'draft') returning id`);
const ej2Id = ej2.rows[0].id;
await as(T1, `update teacher_examples set status = 'submitted' where id = '${ej2Id}'`);
await expectOk("admin rechaza con nota", A,
  `update teacher_examples set status = 'rejected', review_note = 'Mejor con 是', reviewed_by = '${A}', reviewed_at = now() where id = '${ej2Id}' returning status`);
await expectOk("la rechazada sigue siendo de la docente y puede reenviarla", T1,
  `update teacher_examples set zh = '测试词是好的。', status = 'submitted' where id = '${ej2Id}' returning status`);
await expectFail("docente NO borra frases de la base común", T1, `delete from sentences where sense_id = '${S}' returning id`);

console.log("\n— Rotación de frases (20261012000000) —");
const nuevaCol = (await as(T1, `insert into collections (owner_id, title) values ('${T1}', 'Rotación') returning id, examples_shown`)).rows[0];
console.log(`✓ colección nueva con 2 frases por defecto → ${nuevaCol.examples_shown}`);
const lec = (await as(T1, `insert into lessons (teacher_id, collection_id, title, position) values ('${T1}', '${nuevaCol.id}', 'L1', 1) returning id`)).rows[0].id;
const lec2 = (await as(T1, `insert into lessons (teacher_id, collection_id, title, position) values ('${T1}', '${nuevaCol.id}', 'L2', 2) returning id`)).rows[0].id;
const ses = (await as(T1, `insert into class_sessions (lesson_id, teacher_id, join_code) values ('${lec}', '${T1}', 'RXTA22') returning id`)).rows[0].id;
const K1 = "s:00000000-0000-0000-0000-000000000001", K2 = "s:00000000-0000-0000-0000-000000000002";
await expectOk("docente guarda las frases elegidas de su sesión", T1,
  `insert into session_sentences (session_id, sense_id, sentence_key, position) values ('${ses}', '${S}', '${K1}', 1), ('${ses}', '${S}', '${K2}', 2) returning position`);
await expectFail("clave con formato inválido", T1,
  `insert into session_sentences (session_id, sense_id, sentence_key, position) values ('${ses}', '${S}', 'x', 3) returning position`);
await expectFail("otra docente NO ve las frases de esa sesión", T2, `select * from session_sentences`);
await expectFail("otra docente NO escribe en esa sesión", T2,
  `insert into session_sentences (session_id, sense_id, sentence_key, position) values ('${ses}', '${S}', 's:00000000-0000-0000-0000-000000000003', 3) returning position`);
await expectOk("el historial cuenta para otra lección de la misma colección", T1,
  `select count(*)::int as frases from sentence_history('${lec2}', array['${S}']::uuid[])`);
await expectFail("el historial de una docente no lo ve otra", T2,
  `select * from sentence_history('${lec2}', array['${S}']::uuid[])`);
await expectFail("examples_shown fuera de rango", T1,
  `update lessons set examples_shown = 12 where id = '${lec}' returning id`);
console.log("\n— Votación anónima (20261012010000) —");
// Un alumno sin cuenta: rol anon, sin auth.uid().
async function asAnon(sql) {
  await db.exec(`set role anon; select set_config('request.jwt.claim.sub', '', false);`);
  try {
    return await db.query(sql);
  } finally {
    await db.exec(`reset role;`);
  }
}
const VOTER = "a".repeat(64);
const vLesson = (await as(T1, `insert into lessons (teacher_id, title) values ('${T1}', 'Votos') returning id`)).rows[0].id;
const vSes = (await as(T1, `insert into class_sessions (lesson_id, teacher_id, join_code) values ('${vLesson}', '${T1}', 'VXTE22') returning id`)).rows[0].id;
const estado = async (code) => (await asAnon(`select student_vote_state('${code}') as s`)).rows[0].s;
console.log(`✓ código inexistente → ${JSON.stringify(await estado("ZZZZZZ"))}`);
console.log(`✓ clase sin votación abierta → ${JSON.stringify(await estado("vxte22"))}`);
const ev = (await as(T1, `insert into evaluations (session_id, sense_id) values ('${vSes}', '${S}') returning id`)).rows[0].id;
const abierto = await estado("VXTE22");
if (abierto.status !== "open" || abierto.hanzi !== "测试词" || "meaning_es" in abierto) { console.log("✗ estado abierto incorrecto", abierto); process.exitCode = 1; }
else console.log(`✓ votación abierta muestra hanzi y pinyin, sin significado → ${JSON.stringify(abierto)}`);

const vota = async (rating, voter = VOTER, code = "VXTE22", evId = ev) =>
  (await asAnon(`select cast_student_vote('${code}', '${evId}', '${voter}', ${rating}::smallint) as ok`)).rows[0].ok;
if (await vota(3)) console.log("✓ alumno anónimo vota"); else { console.log("✗ no pudo votar"); process.exitCode = 1; }
await vota(1);
const cuenta = (await as(T1, `select count(*)::int as n, max(rating) as r from votes where evaluation_id = '${ev}'`)).rows[0];
if (cuenta.n === 1 && cuenta.r === 1) console.log("✓ votar otra vez cambia el voto, no lo suma"); else { console.log("✗ voto duplicado", cuenta); process.exitCode = 1; }
for (const [label, ok] of [
  ["rating fuera de 1–4", await vota(7)],
  ["hash de votante inválido", await vota(2, "x")],
  ["código de otra clase", await vota(2, VOTER, "ZZZZZZ")],
]) {
  if (ok) { console.log(`✗ ${label}: aceptado`); process.exitCode = 1; } else console.log(`✓ ${label}: rechazado`);
}
await expectFail("anon NO lee los votos", "", `select * from votes`);
await (async () => {
  try { await asAnon(`insert into votes (evaluation_id, voter_hash, rating) values ('${ev}', '${"b".repeat(64)}', 4)`); console.log("✗ anon insertó en votes"); process.exitCode = 1; }
  catch { console.log("✓ anon NO escribe en votes directamente"); }
})();
await as(T1, `update evaluations set status = 'closed', closed_at = now() where id = '${ev}'`);
if (await vota(4, "c".repeat(64))) { console.log("✗ votó con la votación cerrada"); process.exitCode = 1; } else console.log("✓ votación cerrada: no acepta votos");
await as(T1, `update class_sessions set status = 'ended' where id = '${vSes}'`);
console.log(`✓ clase terminada → ${JSON.stringify(await estado("VXTE22"))}`);
await expectOk("la docente ve el voto en los resultados", T1, `select votes_total, votes_1 from session_results where session_id = '${vSes}'`);

// ── Búsqueda del catálogo en la base (migración 20261012020000) ──────────
{
  const busca = async (user, args) => (await as(user, `select search_words(${args}) as r`)).rows[0].r;
  const porPinyin = await busca(T1, `'ceshi'`);
  if (porPinyin.rows.some((r) => r.hanzi === "测试词")) console.log(`✓ la docente busca sin tonos ("ceshi" → 测试词, ${porPinyin.total} resultado/s)`);
  else { console.log("✗ 'ceshi' no encuentra 测试词", porPinyin); process.exitCode = 1; }
  const porNivel = await busca(T1, `'', array[2]`);
  if (!porNivel.rows.some((r) => r.hanzi === "测试词") && porNivel.levels["1"] >= 1) console.log("✓ el filtro de nivel excluye otros niveles y cuenta por nivel");
  else { console.log("✗ filtro de nivel", porNivel); process.exitCode = 1; }
  try { await asAnon(`select search_words('ceshi')`); console.log("✗ anon pudo buscar en el catálogo"); process.exitCode = 1; }
  catch { console.log("✓ anon NO busca en el catálogo"); }
}

// ── Catálogo HSK por nivel (migración 20261017010000) ───────────────────
{
  const cat = async (args) => (await as(T1, `select hsk_catalog(${args}) as r`)).rows[0].r;
  // Cada nivel, página a página: la unión es exactamente el temario, en orden.
  let ok = true;
  for (let lvl = 1; lvl <= 7; lvl++) {
    const official = (await as(T1, `select source_order from word_levels where standard = 'hsk-3.0' and level = ${lvl} order by source_order`)).rows.map((r) => r.source_order);
    const seen = [];
    let first = null;
    for (let off = 0; off < 20000; off += 200) {
      const r = await cat(`${lvl}, '', 200, ${off}`);
      first ??= r.total;
      seen.push(...r.rows.map((x) => x.order));
      if (off + 200 >= r.total) break;
    }
    const same = seen.length === official.length && seen.every((o, i) => o === official[i]) && first === official.length;
    if (!same) { ok = false; console.log(`✗ HSK nivel ${lvl}: páginas ${seen.length} (únicas ${new Set(seen).size}) vs temario ${official.length}, total ${first}`); }
  }
  if (ok) console.log("✓ catálogo HSK: la unión de páginas de cada nivel es el temario exacto, en orden, sin repetidos");

  const counts = (await as(T1, `select hsk_catalog_counts() as r`)).rows[0].r;
  const realCounts = Object.fromEntries((await as(T1, `select level, count(*)::int n from word_levels where standard = 'hsk-3.0' group by level`)).rows.map((r) => [r.level, r.n]));
  if (Object.entries(realCounts).every(([l, n]) => counts[l] === n)) console.log(`✓ conteo por nivel → ${JSON.stringify(counts)}`);
  else { console.log("✗ conteo por nivel", counts, realCounts); process.exitCode = 1; }

  const pin = (r) => r.rows.filter((x) => x.hanzi === "得").map((x) => x.pinyin).sort();
  const dei = await cat(`3, 'dei'`);
  const deTone = await cat(`3, 'dé'`);
  const han = await cat(`3, '得'`);
  if (pin(han).length === 2 && pin(dei).join() === "děi" && pin(deTone).join() === "dé") console.log(`✓ búsqueda: 得 en HSK 3 → ${pin(han).join(", ")}; "dei" → děi; "dé" (con tono) → dé`);
  else { console.log("✗ búsqueda con tonos", pin(han), pin(dei), pin(deTone)); process.exitCode = 1; }
  const lv = han.rows.find((x) => x.hanzi === "得")?.levels ?? [];
  if (lv.includes(2) && lv.includes(3)) console.log(`✓ 得 muestra todos sus niveles → ${JSON.stringify(lv)}`);
  else { console.log("✗ niveles de 得", lv); process.exitCode = 1; }

  try { await asAnon(`select hsk_catalog(1)`); console.log("✗ anon pudo leer el catálogo"); process.exitCode = 1; }
  catch { console.log("✓ anon NO lee el catálogo HSK"); }
  if (!ok) process.exitCode = 1;
}

// ── Lecciones sueltas y mover entre colecciones (hoja de ruta, prioridad 1) ─
{
  const suelta = (await as(T1, `insert into lessons (teacher_id, collection_id, title) values ('${T1}', null, 'Suelta') returning id`)).rows[0].id;
  console.log("✓ la docente crea una lección sin colección");
  const mia = (await as(T1, `insert into collections (owner_id, title) values ('${T1}', 'Clase B') returning id`)).rows[0].id;
  const ajena = (await as(T2, `insert into collections (owner_id, title) values ('${T2}', 'De otra') returning id`)).rows[0].id;
  await expectOk("la mueve a su colección", T1, `update lessons set collection_id = '${mia}', position = 1 where id = '${suelta}' returning collection_id`);
  await expectOk("la vuelve a dejar suelta", T1, `update lessons set collection_id = null, position = null where id = '${suelta}' returning id`);
  await expectFail("NO la mueve a la colección de otra docente", T1, `update lessons set collection_id = '${ajena}', position = 1 where id = '${suelta}'`);
  const sigue = (await as(T1, `select collection_id from lessons where id = '${suelta}'`)).rows[0];
  if (sigue.collection_id === null) console.log("✓ tras el intento rechazado, la lección sigue suelta");
  else { console.log("✗ la lección cambió de colección", sigue); process.exitCode = 1; }
}

// ── Presentación rápida (hoja de ruta, prioridad 3) ─────────────────────
{
  const rapida = (await as(T1, `insert into lessons (teacher_id, collection_id, title, quick) values ('${T1}', null, 'HSK 1 · hoy', true) returning id`)).rows[0].id;
  console.log("✓ la docente crea una lección rápida (suelta y oculta)");
  const col = (await as(T1, `insert into collections (owner_id, title) values ('${T1}', 'Con rápida') returning id`)).rows[0].id;
  await expectFail("una lección rápida NO puede estar en una colección", T1, `update lessons set collection_id = '${col}', position = 1 where id = '${rapida}'`);
  await expectOk("guardarla quita la marca (prioridad 4)", T1, `update lessons set quick = false where id = '${rapida}' returning quick`);
}

// ── Archivar (lecciones y colecciones propias) ──────────────────────────
{
  const mia = (await as(T1, `insert into collections (owner_id, title) values ('${T1}', 'Para archivar') returning id`)).rows[0].id;
  const ajena = (await as(T2, `insert into collections (owner_id, title) values ('${T2}', 'Ajena') returning id`)).rows[0].id;
  await expectOk("la docente archiva su colección", T1, `update collections set archived_at = now() where id = '${mia}' returning id`);
  await expectOk("y la restaura", T1, `update collections set archived_at = null where id = '${mia}' returning id`);
  const r = await as(T1, `update collections set archived_at = now() where id = '${ajena}' returning id`);
  if (r.rows.length === 0) console.log("✓ NO archiva la colección de otra docente (0 filas)");
  else { console.log("✗ archivó una colección ajena"); process.exitCode = 1; }
}

// ── Lección de ejemplo (2026-10-18) ─────────────────────────────────────
{
  // La original: suelta del admin, marcada como demo pública, con la palabra de prueba
  // y una nota que cita otra palabra (龘龘) y un carácter suelto.
  await db.exec(`
    insert into words (id, hanzi, hsk_level) values ('00000000-0000-0000-0000-00000000aaa2','龘龘',1);
    insert into senses (id, word_id, position, pinyin, meaning_es) values ('00000000-0000-0000-0000-00000000bbb2','00000000-0000-0000-0000-00000000aaa2',1,'dádá','prueba');
    update senses set nuance_es = 'Más corto: 龘龘一下。' where id = '00000000-0000-0000-0000-00000000bbbb';
    insert into lessons (id, teacher_id, title, public_demo) values ('00000000-0000-0000-0000-0000000000e1','${A}','Lección de ejemplo',true);
    insert into lesson_items (lesson_id, sense_id, position) values ('00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-00000000bbbb',1);
  `);
  await expectFail("NO puede haber dos lecciones de demo", A, `insert into lessons (teacher_id, title, public_demo) values ('${A}','Otra',true)`);
  const dada = (await db.query(`select give_example_lesson('${T1}') as id`)).rows[0].id;
  if (dada) console.log("✓ la docente recibe su copia de la lección de ejemplo");
  else { console.log("✗ no recibió la copia"); process.exitCode = 1; }
  await expectOk("la copia es suya, suelta y con sus palabras", T1,
    `select l.title, l.collection_id, count(i.*)::int as items from lessons l join lesson_items i on i.lesson_id = l.id where l.id = '${dada}' group by l.title, l.collection_id`);
  await expectOk("puede borrarla", T1, `delete from lessons where id = '${dada}' returning id`);
  const otra = (await db.query(`select give_example_lesson('${T1}') as id`)).rows[0].id;
  if (otra === null) console.log("✓ borrada, no se le vuelve a dar");
  else { console.log("✗ se le dio otra copia"); process.exitCode = 1; }
  if ((await db.query(`select give_example_lesson('${A}') as id`)).rows[0].id === null) console.log("✓ el admin no recibe copia");
  else { console.log("✗ el admin recibió copia"); process.exitCode = 1; }
  const T3 = "00000000-0000-0000-0000-0000000000b3";
  await db.exec(`insert into auth.users (id, email) values ('${T3}','t3@x')`);
  await db.exec(`update profiles set role = 'teacher' where id = '${T3}'`); // las docentes se ascienden tras crearse (scripts/crear-usuario.mjs)
  const nuevas = (await as(T3, `select count(*)::int n from lessons where teacher_id = '${T3}'`)).rows[0].n;
  if (nuevas === 1) console.log("✓ una docente nueva la recibe al crearse");
  else { console.log("✗ la docente nueva tiene", nuevas, "lecciones"); process.exitCode = 1; }
  await expectFail("otra docente NO ve la original", T2, `select id from lessons where public_demo`);

  const demo = (await asAnon(`select public_demo_lesson() as d`)).rows[0].d;
  const citas = (demo?.note_words ?? []).map((w) => w.hanzi);
  if (demo?.title === "Lección de ejemplo" && demo.items.length === 1 && demo.items[0].word.hanzi === "测试词" && citas.includes("龘龘"))
    console.log(`✓ anon lee la demo pública (1 palabra; la nota cita → ${citas.join(", ")})`);
  else { console.log("✗ demo pública", JSON.stringify(demo)); process.exitCode = 1; }
  try { await asAnon(`select hanzi from words`); console.log("✗ anon leyó el catálogo"); process.exitCode = 1; }
  catch { console.log("✓ anon sigue sin leer el catálogo directamente"); }
}

// ── Compartir una lección con enlace público (2026-10-19) ───────────────
{
  const leccion = (await as(T1, `insert into lessons (teacher_id, title) values ('${T1}', 'Para compartir') returning id`)).rows[0].id;
  await as(T1, `insert into lesson_items (lesson_id, sense_id, position) values ('${leccion}', '00000000-0000-0000-0000-00000000bbbb', 1)`);
  await db.exec(`insert into teacher_examples (teacher_id, sense_id, zh, status) values ('${T1}', '00000000-0000-0000-0000-00000000bbbb', '我的句子。', 'draft')`);
  const code = "abcdefghijklmnop1234";
  await expectFail("otra docente NO comparte una lección ajena", T2, `update lessons set share_token = 'zzzzzzzzzzzzzzzzzzzz' where id = '${leccion}'`);
  await expectFail("un código corto no vale", T1, `update lessons set share_token = 'corto' where id = '${leccion}'`);
  await expectOk("la docente comparte su lección", T1, `update lessons set share_token = '${code}' where id = '${leccion}' returning title`);
  const shared = (await asAnon(`select shared_lesson('${code}') as d`)).rows[0].d;
  if (shared?.title === "Para compartir" && shared.items.length === 1 && shared.own_examples.some((e) => e.zh === "我的句子。"))
    console.log("✓ anon ve la lección compartida, con las frases propias de la docente");
  else { console.log("✗ lección compartida", JSON.stringify(shared)); process.exitCode = 1; }
  const wrong = (await asAnon(`select shared_lesson('nonononononononono') as d`)).rows[0].d;
  if (wrong === null) console.log("✓ un código que no existe no devuelve nada");
  else { console.log("✗ código inventado devolvió algo"); process.exitCode = 1; }
  try { await asAnon(`select lesson_payload('${leccion}')`); console.log("✗ anon llamó a lesson_payload"); process.exitCode = 1; }
  catch { console.log("✓ anon NO puede pedir cualquier lección por id"); }
  await expectOk("deja de compartir", T1, `update lessons set share_token = null where id = '${leccion}' returning id`);
  if ((await asAnon(`select shared_lesson('${code}') as d`)).rows[0].d === null) console.log("✓ al dejar de compartir, el enlace muere");
  else { console.log("✗ el enlace sigue vivo"); process.exitCode = 1; }
  const demo = (await asAnon(`select public_demo_lesson() as d`)).rows[0].d;
  if (demo?.title === "Lección de ejemplo") console.log("✓ la demo pública sigue igual con la función común");
  else { console.log("✗ demo pública", JSON.stringify(demo)?.slice(0, 120)); process.exitCode = 1; }
}

// ── Funciones internas cerradas (2026-10-19) ────────────────────────────
// Solo anon: los datos de prueba conceden a mano todas las funciones a
// authenticated. En Supabase, con sesión responden 403 (verificado en dev).
for (const fn of [`give_example_lesson('${T2}')`, `lesson_payload('00000000-0000-0000-0000-000000000000')`]) {
  try { await asAnon(`select ${fn}`); console.log(`✗ anon pudo llamar a ${fn.split("(")[0]}`); process.exitCode = 1; }
  catch { console.log(`✓ anon NO llama a ${fn.split("(")[0]}`); }
}

// ── Cuenta y avance del estudiante (20261109000000) ─────────────────────
{
  const E1 = "00000000-0000-0000-0000-0000000000e1";
  const E2 = "00000000-0000-0000-0000-0000000000e2";
  const S = "00000000-0000-0000-0000-00000000bbbb";
  console.log("\n— Estudiante (20261109000000) —");
  await db.exec(`insert into auth.users (id, email) values ('${E1}','e1@x'),('${E2}','e2@x');`);
  // Los datos de prueba conceden todo a authenticated; aquí se restablece lo que fija la migración.
  await db.exec(`revoke update, delete on student_events from authenticated;
    revoke update on profiles from authenticated;
    grant update (display_name, reviews_languages) on profiles to authenticated;`);
  const rol = (await db.query(`select role from profiles where id = '${E1}'`)).rows[0]?.role;
  if (rol === "student") console.log("✓ un usuario nuevo nace como student, no como docente");
  else { console.log(`✗ rol por defecto: ${rol}`); process.exitCode = 1; }

  const ses = await expectOk("el alumno abre una sesión", E1,
    `insert into student_sessions (student_id) values ('${E1}') returning id`);
  const sid = ses?.rows?.[0]?.id;
  await expectOk("el alumno registra un evento de escritura", E1,
    `insert into student_events (student_id, session_id, sense_id, skill, exercise, outcome, mistakes, failed_strokes, ms_total)
     values ('${E1}', '${sid}', '${S}', 'write', 'strokes', 'correct', 2, '{3,5}', 8000) returning outcome`);
  await expectOk("el evento guarda la autovaloración", E1,
    `insert into student_events (student_id, session_id, sense_id, skill, exercise, outcome, rating) values ('${E1}', '${sid}', '${S}', 'write', 'strokes', 'wrong', 2) returning rating`);
  await expectFail("la valoración fuera de 1–4 se rechaza", E1,
    `insert into student_events (student_id, sense_id, skill, exercise, outcome, rating) values ('${E1}', '${S}', 'write', 'strokes', 'wrong', 9)`);
  await expectFail("el alumno NO registra eventos a nombre de otro", E1,
    `insert into student_events (student_id, sense_id, skill, exercise, outcome) values ('${E2}', '${S}', 'write', 'strokes', 'correct')`);
  await expectFail("el alumno NO cuelga un evento de la sesión de otro", E2,
    `insert into student_events (student_id, session_id, sense_id, skill, exercise, outcome) values ('${E2}', '${sid}', '${S}', 'write', 'strokes', 'correct')`);
  await expectFail("otro alumno NO ve los eventos ajenos", E2, `select * from student_events`);
  await expectFail("los eventos no se editan", E1, `update student_events set outcome = 'wrong' where student_id = '${E1}'`);
  await expectFail("los eventos no se borran", E1, `delete from student_events where student_id = '${E1}'`);
  await expectFail("un docente NO ve el avance de un alumno", T1, `select * from student_events`);
  await expectOk("el alumno guarda el estado de su palabra", E1,
    `insert into student_word_state (student_id, sense_id, skill, stage, interval_days) values ('${E1}', '${S}', 'write', 'fragile', 1) returning stage`);
  await expectFail("otro alumno NO toca el estado ajeno", E2, `update student_word_state set stage = 'mastered'`);
  await expectOk("el alumno marca «ya la sé»", E1,
    `insert into student_known_flags (student_id, sense_id, kind) values ('${E1}', '${S}', 'known') returning kind`);
  await expectFail("rol inválido rechazado", A, `update profiles set role = 'alumno' where id = '${E1}'`);
  await expectFail("el alumno NO se sube a admin", E1, `update profiles set role = 'admin' where id = '${E1}'`);
  try { await db.query(`set role anon; select * from student_events`); console.log("✗ anon lee eventos"); process.exitCode = 1; }
  catch { console.log("✓ anon NO lee eventos"); }
  finally { await db.exec(`reset role;`); }
  // ── Meta diaria y favoritas (20261109030000) ──
  await expectOk("el alumno guarda su meta diaria", E1,
    `insert into student_settings (student_id, daily_goal_minutes) values ('${E1}', 15) returning daily_goal_minutes`);
  await expectFail("la meta fuera de rango se rechaza", E1, `update student_settings set daily_goal_minutes = 0 where student_id = '${E1}'`);
  await expectFail("otro alumno NO ve la meta ajena", E2, `select * from student_settings`);
  await expectFail("el alumno NO guarda la meta de otro", E2, `insert into student_settings (student_id) values ('${E1}')`);
  await expectOk("el alumno marca una favorita", E1,
    `insert into student_bookmarks (student_id, sense_id) values ('${E1}', '${S}') returning sense_id`);
  await expectOk("la favorita convive con «ya la sé»", E1, `select 1 from student_known_flags where student_id = '${E1}'`);
  await expectFail("otro alumno NO borra favoritas ajenas", E2, `delete from student_bookmarks`);
  await expectFail("un docente NO ve favoritas de alumnos", T1, `select * from student_bookmarks`);
  // ── El alumno no escribe en nada de docente (20261109010000) ──
  await expectFail("el alumno NO crea colecciones", E1, `insert into collections (owner_id, title) values ('${E1}', 'mía') returning id`);
  await expectFail("el alumno NO crea lecciones", E1, `insert into lessons (teacher_id, title) values ('${E1}', 'mía') returning id`);
  await expectFail("el alumno NO crea sesiones de clase", E1, `insert into class_sessions (teacher_id) values ('${E1}') returning id`);
  await expectFail("el alumno NO copia plantillas", E1, `select copy_collection('00000000-0000-0000-0000-0000000000c1')`);
  await expectOk("el alumno SÍ lee las plantillas", E1, `select title from collections where owner_id is null`);
  await expectOk("la docente SIGUE creando lecciones", T1, `insert into lessons (teacher_id, title) values ('${T1}', 'sigue funcionando') returning title`);
  await expectOk("la docente SIGUE creando colecciones", T1, `insert into collections (owner_id, title) values ('${T1}', 'sigue') returning title`);
  await expectOk("el admin SIGUE editando plantillas", A, `update collections set title = 'HSK 1' where owner_id is null returning title`);
}

// ── Escritura en clase (20261118000000) ─────────────────────────────────
{
  console.log("\n— Escritura en clase (20261118000000) —");
  const E3 = "00000000-0000-0000-0000-0000000000e3";
  await db.exec(`insert into auth.users (id, email) values ('${E3}','e3@x');`);
  await db.exec(`revoke update, delete on student_events from authenticated;`);
  const ok = (cond, label, extra = "") => {
    if (cond) console.log(`✓ ${label}`);
    else { console.log(`✗ ${label} ${extra}`); process.exitCode = 1; }
  };
  const V = (c) => c.repeat(64);
  const CODE = "WXTE22";
  const wSes = (await as(T1, `insert into class_sessions (lesson_id, teacher_id, join_code, live_mode) values ('${vLesson}', '${T1}', '${CODE}', 'write') returning id`)).rows[0].id;
  const CFG = `'{"limits":[{"upTo":null,"max":5}],"perStroke":3,"pass":80,"guide":true}'::jsonb`;
  const wEv = (await as(T1, `insert into evaluations (session_id, sense_id, kind, write_config) values ('${wSes}', '${S}', 'write', ${CFG}) returning id`)).rows[0].id;

  const state = (await asAnon(`select student_vote_state('${CODE}') as s`)).rows[0].s;
  ok(state.status === "open" && state.kind === "write" && state.config?.perStroke === 3 && !("meaning_es" in state), "la ronda de escribir llega con su tipo y sus límites, sin significado", JSON.stringify(state));

  const join = async (voter, nick, acct = false, code = CODE) =>
    (await asAnon(`select join_class('${code}', '${voter}', '${nick}', ${acct}) as r`)).rows[0].r;
  const j1 = await join(V("1"), "Ana");
  ok(j1.status === "ok" && j1.name === "Ana", "un alumno entra con un apodo", JSON.stringify(j1));
  const j2 = await join(V("2"), "ana");
  ok(j2.status === "ok" && j2.name === "ana 2", "el mismo apodo de otro alumno recibe un número (sin distinguir mayúsculas)", JSON.stringify(j2));
  const j3 = await join(V("3"), "  ANA  ");
  ok(j3.name === "ANA 3", "los espacios se recortan y el número sigue", JSON.stringify(j3));
  ok((await join(V("4"), "   ")).status === "name_required", "sin apodo ni cuenta pide un nombre");
  ok((await join("zz", "Luz")).status === "invalid", "un hash de alumno inválido se rechaza");
  ok((await join(V("4"), "Luz", false, "ZZZZZZ")).status === "invalid", "un código de otra clase se rechaza");
  ok((await join(V("4"), "Luz", true)).name === "Luz", "pedir la cuenta sin haber iniciado sesión cae al apodo");
  const j1b = await join(V("1"), "Ana B");
  const cuenta = (await as(T1, `select count(*)::int as n from session_participants where session_id = '${wSes}' and voter_hash = '${V("1")}'`)).rows[0].n;
  ok(j1b.name === "Ana B" && cuenta === 1, "volver a entrar cambia el nombre, no suma otro alumno", JSON.stringify(j1b));

  // Con cuenta: el nombre es el de su perfil.
  const perfil = (await db.query(`select display_name from profiles where id = '${E3}'`)).rows[0]?.display_name;
  const jc = (await as(E3, `select join_class('${CODE}', '${V("5")}', '', true) as r`)).rows[0].r;
  ok(jc.status === "ok" && jc.name === perfil, "con su cuenta, el nombre es el de su perfil", JSON.stringify({ jc, perfil }));
  const stud = (await as(T1, `select student_id from session_participants where session_id = '${wSes}' and voter_hash = '${V("5")}'`)).rows[0]?.student_id;
  ok(stud === E3, "queda la cuenta del alumno que eligió entrar con ella");
  const jcAp = (await as(E3, `select join_class('${CODE}', '${V("6")}', 'Tito', false) as r`)).rows[0].r;
  const stud2 = (await as(T1, `select student_id from session_participants where session_id = '${wSes}' and voter_hash = '${V("6")}'`)).rows[0]?.student_id;
  ok(jcAp.name === "Tito" && stud2 === null, "con sesión iniciada pero eligiendo apodo, no se guarda su cuenta", JSON.stringify(jcAp));

  const attemptOf = (mark) => `jsonb_build_object('v', 1, 'mark', '${mark}')`;
  const send = async (voter, mark = "a", code = CODE, ev = wEv) =>
    (await asAnon(`select submit_student_write('${code}', '${ev}', '${voter}', ${attemptOf(mark)}) as r`)).rows[0].r;
  ok((await send(V("9"))) === "not_joined", "no entrega quien no entró a la clase");
  ok((await send(V("1"), "primero")) === "ok", "un alumno que entró entrega su intento");
  ok((await send(V("1"), "segundo")) === "duplicate", "un segundo intento no se acepta");
  const guardado = (await as(T1, `select attempt ->> 'mark' as m from evaluation_writes where evaluation_id = '${wEv}' and voter_hash = '${V("1")}'`)).rows[0].m;
  ok(guardado === "primero", "solo cuenta el primer intento", guardado);
  ok((await send(V("1"), "x", "ZZZZZZ")) === "invalid", "un código inexistente se rechaza");
  ok((await send("zz")) === "invalid", "un hash inválido se rechaza");
  const grande = (await asAnon(`select submit_student_write('${CODE}', '${wEv}', '${V("2")}', jsonb_build_object('a', repeat('x', 21000))) as r`)).rows[0].r;
  ok(grande === "invalid", "un intento enorme se rechaza");
  const noObjeto = (await asAnon(`select submit_student_write('${CODE}', '${wEv}', '${V("2")}', '[1,2]'::jsonb) as r`)).rows[0].r;
  ok(noObjeto === "invalid", "un intento que no es un objeto se rechaza");

  // Una ronda de votar no recibe escritura, y una ronda de otra clase tampoco.
  const vSes2 = (await as(T1, `insert into class_sessions (lesson_id, teacher_id, join_code) values ('${vLesson}', '${T1}', 'WXTE33') returning id`)).rows[0].id;
  const vEv2 = (await as(T1, `insert into evaluations (session_id, sense_id) values ('${vSes2}', '${S}') returning id`)).rows[0].id;
  const vState = (await asAnon(`select student_vote_state('WXTE33') as s`)).rows[0].s;
  ok(vState.kind === "vote", "una ronda de votar llega como tipo «vote»", JSON.stringify(vState));
  await join(V("7"), "Rosa", false, "WXTE33");
  ok((await send(V("7"), "x", "WXTE33", vEv2)) === "invalid", "una ronda de votar no recibe escritura");
  ok((await send(V("7"), "x", "WXTE33", wEv)) === "invalid", "una ronda de otra clase no recibe el intento");

  // Ronda cerrada: 60 s de gracia, después no.
  await as(T1, `update evaluations set status = 'closed', closed_at = now() - interval '10 seconds' where id = '${wEv}'`);
  ok((await send(V("2"), "tarde")) === "ok", "quien termina justo al cerrarse la ronda todavía entrega (gracia de 60 s)");
  await as(T1, `update evaluations set closed_at = now() - interval '5 minutes' where id = '${wEv}'`);
  ok((await send(V("3"), "muy tarde")) === "closed", "pasada la gracia, la ronda cerrada no recibe intentos");

  // Quién lee qué.
  const n = async (user, table) => (await as(user, `select count(*)::int as n from ${table}`)).rows[0].n;
  ok((await n(T1, "evaluation_writes")) === 2 && (await n(T1, "session_participants")) >= 5, "la docente ve los intentos y los participantes de su clase");
  await expectFail("otra docente NO ve los intentos", T2, `select * from evaluation_writes`);
  await expectFail("otra docente NO ve los participantes", T2, `select * from session_participants`);
  await expectFail("un alumno con cuenta NO ve los intentos", E3, `select * from evaluation_writes`);
  await expectFail("un alumno con cuenta NO ve los participantes", E3, `select * from session_participants`);
  await expectFail("anon NO lee los intentos", "", `select * from evaluation_writes`);
  for (const [tabla, vals] of [
    ["evaluation_writes", `('${wEv}', '${V("8")}', '{}'::jsonb)`],
    ["session_participants", `('${wSes}', '${V("8")}', 'Hack', null)`],
  ]) {
    try { await asAnon(`insert into ${tabla} values ${vals}`); console.log(`✗ anon insertó en ${tabla}`); process.exitCode = 1; }
    catch { console.log(`✓ anon NO escribe en ${tabla} directamente`); }
  }
  await expectFail("la docente NO escribe intentos desde el cliente", T1, `insert into evaluation_writes (evaluation_id, voter_hash, attempt) values ('${wEv}', '${V("8")}', '{}'::jsonb)`);
  await expectOk("la docente SÍ cambia el modo y los límites de su clase", T1, `update class_sessions set live_mode = 'vote', write_config = '{"perStroke":2}'::jsonb where id = '${wSes}' returning live_mode`);
  await expectFail("el modo de la clase solo admite vote o write", T1, `update class_sessions set live_mode = 'otro' where id = '${wSes}'`);

  await as(T1, `update class_sessions set status = 'ended' where id = '${wSes}'`);
  ok((await join(V("a"), "Tarde")).status === "invalid", "con la clase terminada ya no se puede entrar");
}

// ── Keep-alive con escritura (20261210000000) ───────────────────────────
{
  console.log("\n— Keep-alive (20261210000000) —");
  const ping = async () => (await asAnon(`select keepalive_ping() as t`)).rows[0].t;
  const t1 = await ping();
  const t2 = await ping();
  const fila = (await db.query(`select pings from keepalive`)).rows;
  if (t1 && t2 && fila.length === 1 && Number(fila[0].pings) === 2) console.log("✓ anon llama a keepalive_ping y escribe (una sola fila, 2 pings)");
  else { console.log("✗ keepalive_ping", t1, t2, fila); process.exitCode = 1; }
  try { await asAnon(`select * from keepalive`); console.log("✗ anon leyó keepalive"); process.exitCode = 1; }
  catch { console.log("✓ anon NO lee la tabla keepalive"); }
  try { await asAnon(`update keepalive set pings = 0`); console.log("✗ anon escribió keepalive"); process.exitCode = 1; }
  catch { console.log("✓ anon NO escribe la tabla keepalive directamente"); }
}

// ── Gramática con IA (20261227000000) ───────────────────────────────────
{
  console.log("\n— Gramática con IA (20261227000000) —");
  const ok = (cond, label, extra = "") => {
    console.log(`${cond ? "✓" : "✗"} ${label}${extra ? " " + extra : ""}`);
    if (!cond) process.exitCode = 1;
  };
  const G = "00000000-0000-0000-0000-0000000000f1"; // alumno
  await db.exec(`insert into auth.users (id, email) values ('${G}', 'g@x')`);
  const rol = (await db.query(`select role from profiles where id = '${G}'`)).rows[0]?.role;
  ok(rol === "student", "el alumno de prueba es student");

  // Escritura directa: bloqueada para alumno y docente (RLS sin políticas de escritura).
  await expectFail("el alumno NO escribe veredictos directamente", G,
    `insert into grammar_ai_verdicts (prompt_id, answer, prompt_hash, correct, same_meaning, explanation) values ('p-1', '我', 'h', true, true, 'x') returning id`);
  await expectFail("la docente NO escribe veredictos directamente", T1,
    `insert into grammar_ai_verdicts (prompt_id, answer, prompt_hash, correct, same_meaning, explanation) values ('p-1', '我', 'h', true, true, 'x') returning id`);
  await expectFail("el alumno NO toca su techo directamente", G,
    `insert into grammar_ai_usage (student_id, day, calls) values ('${G}', current_date, 0) returning calls`);
  await expectFail("el alumno NO toca el gasto del día", G,
    `insert into grammar_ai_spend (day, usd) values (current_date, 0) returning day`);

  // Guardar exige el token del servidor.
  try {
    await as(G, `select grammar_ai_save('falso', 'p-1', '我', 'h', true, true, 'x', '', 'm', 1, 1, 0.001)`);
    ok(false, "grammar_ai_save con token falso debía fallar");
  } catch (e) { ok(/no autorizado/.test(e.message), "grammar_ai_save rechaza un token falso"); }
  try {
    await as(G, `select grammar_ai_save(null, 'p-1', '我', 'h', true, true, 'x', '', 'm', 1, 1, 0.001)`);
    ok(false, "grammar_ai_save sin token debía fallar");
  } catch (e) { ok(/no autorizado/.test(e.message), "grammar_ai_save rechaza sin token"); }
  const secret = process.env.GRAMMAR_AI_SECRET;
  if (secret) {
    await as(G, `select grammar_ai_save('${secret.replace(/'/g, "''")}', 'p-1', '我很想', 'h', true, true, 'Bien.', '我很想', 'm', 600, 70, 0.0004)`);
    const v = (await db.query(`select correct, status from grammar_ai_verdicts where answer = '我很想'`)).rows[0];
    ok(v?.correct === true && v?.status === "ai", "con el token del servidor SÍ guarda el veredicto");
    const s = (await db.query(`select calls, usd from grammar_ai_spend`)).rows[0];
    ok(Number(s?.calls) === 1 && Number(s?.usd) > 0, "y suma el gasto del día");
  } else console.log("· sin GRAMMAR_AI_SECRET en el entorno: no se prueba el guardado con el token bueno");

  // Un veredicto de prueba, sembrado como dueño.
  await db.exec(`insert into grammar_ai_verdicts (prompt_id, answer, prompt_hash, correct, same_meaning, explanation)
                 values ('p-2', '我要去', 'h2', true, true, 'Correcta.')`);

  const look = await as(G, `select * from grammar_ai_lookup('p-2', '我要去', 'h2')`);
  ok(look.rows.length === 1 && look.rows[0].correct === true, "el alumno lee un veredicto guardado con grammar_ai_lookup");
  ok((await as(G, `select * from grammar_ai_lookup('p-2', '我要去', 'otra-huella')`)).rows.length === 0, "con otra huella de consigna no lo encuentra");
  try { await asAnon(`select * from grammar_ai_lookup('p-2', '我要去', 'h2')`); ok(false, "anon NO debía llamar a grammar_ai_lookup"); }
  catch { ok(true, "anon NO llama a grammar_ai_lookup"); }
  await expectFail("el alumno NO lee la lista de veredictos", G, `select id from grammar_ai_verdicts`);
  await expectOk("la docente SÍ lee la lista de veredictos", T1, `select answer, seen from grammar_ai_verdicts where prompt_id = 'p-2'`);

  // Techo diario: 100 llamadas por alumno.
  let reserved = 0;
  for (let i = 0; i < 101; i++) if ((await as(G, `select grammar_ai_reserve() as r`)).rows[0].r) reserved++;
  ok(reserved === 100, "el techo deja 100 llamadas al día por alumno", `(${reserved})`);
  // Cada reserva aparta el peor caso (dos llamadas, USD 0,0018) en el tope ANTES de llamar a la IA.
  const reservado = Number((await db.query(`select reserved_usd from grammar_ai_spend`)).rows[0].reserved_usd);
  ok(Math.abs(reservado - 100 * 0.0018) < 1e-9, "las 100 reservas apartan el peor caso en el tope", `(USD ${reservado})`);
  // Tope global: con USD 1 gastados, nadie reserva.
  const T3 = "00000000-0000-0000-0000-0000000000f2";
  await db.exec(`insert into auth.users (id, email) values ('${T3}', 'g2@x');
                 insert into grammar_ai_spend (day, reserved_usd) values ((now() at time zone 'America/Lima')::date, 1.0)
                 on conflict (day) do update set reserved_usd = 1.0`);
  ok((await as(T3, `select grammar_ai_reserve() as r`)).rows[0].r === false, "con el tope de gasto del día alcanzado, nadie reserva");

  // «Vista»: el alumno no la infla con lookup; solo el servidor con su token (touch).
  const seenAntes = Number((await db.query(`select seen from grammar_ai_verdicts where prompt_id = 'p-2'`)).rows[0].seen);
  for (let i = 0; i < 5; i++) await as(G, `select * from grammar_ai_lookup('p-2', '我要去', 'h2')`);
  ok(Number((await db.query(`select seen from grammar_ai_verdicts where prompt_id = 'p-2'`)).rows[0].seen) === seenAntes, "lookup no cuenta «vista» (nadie infla el orden de la revisión)");
  try { await as(G, `select grammar_ai_touch('falso', 'p-2', '我要去', 'h2')`); ok(false, "touch con token falso debía fallar"); }
  catch (e) { ok(/no autorizado/.test(e.message), "grammar_ai_touch exige el token del servidor"); }
  if (secret) {
    await as(G, `select grammar_ai_touch('${secret.replace(/'/g, "''")}', 'p-2', '我要去', 'h2')`);
    ok(Number((await db.query(`select seen from grammar_ai_verdicts where prompt_id = 'p-2'`)).rows[0].seen) === seenAntes + 1, "con el token, touch suma una «vista»");
    // Una llamada fallida (sin veredicto) anota el gasto real y no guarda nada en el caché.
    const antes = Number((await db.query(`select count(*) from grammar_ai_verdicts`)).rows[0].count);
    await as(G, `select grammar_ai_save('${secret.replace(/'/g, "''")}', 'p-3', '我们', 'h3', null, null, '', '', 'm', 700, 400, 0.0008)`);
    ok(Number((await db.query(`select count(*) from grammar_ai_verdicts`)).rows[0].count) === antes, "una respuesta inútil de la IA no entra al caché");
  }

  // Disputa y revisión.
  await as(G, `select grammar_ai_dispute('p-2', '我要去', 'h2')`);
  ok((await db.query(`select status, disputes from grammar_ai_verdicts where prompt_id = 'p-2'`)).rows[0].status === "disputed", "«¿No estás de acuerdo?» lo marca como disputado");
  const vid = (await db.query(`select id from grammar_ai_verdicts where prompt_id = 'p-2'`)).rows[0].id;
  try { await as(G, `select grammar_ai_review(${vid}, false, true, 'x', '')`); ok(false, "el alumno NO debía revisar"); }
  catch (e) { ok(/no autorizado/.test(e.message), "el alumno NO revisa veredictos"); }
  await as(T1, `select grammar_ai_review(${vid}, false, true, 'El orden está mal.', '我想去')`);
  const r = (await db.query(`select status, correct, reviewed_by from grammar_ai_verdicts where id = ${vid}`)).rows[0];
  ok(r.status === "corrected" && r.correct === false && r.reviewed_by === T1, "la docente corrige el veredicto y queda firmado");

  // Disputas: como mucho 20 al día por alumno.
  const disputasAntes = Number((await db.query(`select disputes from grammar_ai_verdicts where id = ${vid}`)).rows[0].disputes);
  for (let i = 0; i < 30; i++) await as(G, `select grammar_ai_dispute('p-2', '我要去', 'h2')`);
  const disputas = Number((await db.query(`select disputes from grammar_ai_verdicts where id = ${vid}`)).rows[0].disputes) - disputasAntes;
  ok(disputas === 19, "las disputas tienen techo diario por alumno (20 en total)", `(+${disputas} tras la primera)`);

  // Borrar: solo el equipo.
  try { await as(G, `select grammar_ai_delete(${vid})`); ok(false, "el alumno NO debía borrar"); }
  catch (e) { ok(/no autorizado/.test(e.message), "el alumno NO borra veredictos"); }
  await as(T1, `select grammar_ai_delete(${vid})`);
  ok((await db.query(`select count(*) from grammar_ai_verdicts where id = ${vid}`)).rows[0].count == 0, "la docente borra una frase guardada");
}

// ── Reportes de contenido (20261227020000) ──────────────────────────────
{
  console.log("\n— Reportes de contenido (20261227020000) —");
  const ok = (cond, label, extra = "") => {
    console.log(`${cond ? "✓" : "✗"} ${label}${extra ? " " + extra : ""}`);
    if (!cond) process.exitCode = 1;
  };
  const R1 = "00000000-0000-0000-0000-000000000ee1"; // alumno
  const R2 = "00000000-0000-0000-0000-000000000ee2"; // otro alumno
  await db.exec(`insert into auth.users (id, email) values ('${R1}', 'r1@x'), ('${R2}', 'r2@x')`);
  const report = (comment = "") => `insert into content_reports (exercise, item_id, question, expected, answer, correct, reason, comment)
    values ('elegir', '${S}', '¿Qué significa? 测试词', 'prueba', 'casa', false, 'wrong_answer', '${comment}')`;

  await expectOk("el alumno manda un reporte (user_id lo pone la base)", R1, report("creo que es otra"));
  ok((await db.query(`select user_id from content_reports`)).rows[0]?.user_id === R1, "el reporte queda a su nombre");
  await expectFail("el alumno NO manda un reporte a nombre de otro", R1,
    `insert into content_reports (user_id, exercise, item_id, question, correct, reason) values ('${R2}', 'oir', 'x', 'q', true, 'other')`);
  for (const e of ["escribir", "frases", "teclear"]) await expectOk(`«${e}» admite reportes`, R2, `insert into content_reports (exercise, item_id, question, correct, reason) values ('${e}', 'x', 'q', true, 'other')`);
  await expectFail("ejercicio fuera de la lista: rechazado", R2, `insert into content_reports (exercise, item_id, question, correct, reason) values ('parejas', 'x', 'q', true, 'other')`);
  await expectFail("motivo fuera de la lista: rechazado", R1,
    `insert into content_reports (exercise, item_id, question, correct, reason) values ('oir', 'x', 'q', true, 'spam')`);
  await expectFail("comentario de más de 500: rechazado", R1, report("a".repeat(501)));
  try { await asAnon(report()); ok(false, "anon NO debía mandar reportes"); }
  catch { ok(true, "sin sesión (anon) NO manda reportes"); }
  await expectOk("el otro alumno manda el suyo", R2, report());
  await expectFail("el alumno NO lee los reportes de otros", R1, `select id from content_reports where user_id = '${R2}'`);
  await expectFail("el alumno NO lee ni los suyos", R1, `select id from content_reports where user_id = '${R1}'`);
  await expectFail("el alumno NO borra reportes", R1, `delete from content_reports returning id`);
  await expectFail("el alumno NO se marca resuelto", R1, `update content_reports set resolved_at = now() returning id`);

  // Techo: 30 al día por alumno (ya mandó 1).
  let sent = 1;
  for (let i = 0; i < 35; i++) {
    try { await as(R1, report()); sent++; } catch { /* el techo */ }
  }
  ok(sent === 30, "el techo deja 30 reportes al día por alumno", `(${sent})`);
  await expectOk("el techo de uno no frena a otro alumno", R2, report());

  // Equipo.
  const total = Number((await db.query(`select count(*) from content_reports`)).rows[0].count);
  const visto = await as(T1, `select count(*)::int as n from content_reports`);
  ok(visto.rows[0].n === total, "la docente lee todos los reportes", `(${visto.rows[0].n})`);
  const admin = await as(A, `select count(*)::int as n from content_reports`);
  ok(admin.rows[0].n === total, "la admin lee todos los reportes");
  const rid = (await db.query(`select id from content_reports order by id limit 1`)).rows[0].id;
  try { await as(R1, `select content_report_resolve(${rid})`); ok(false, "el alumno NO debía resolver"); }
  catch (e) { ok(/no autorizado/.test(e.message), "el alumno NO marca reportes como resueltos"); }
  await as(T1, `select content_report_resolve(${rid})`);
  const res = (await db.query(`select resolved_at, resolved_by from content_reports where id = ${rid}`)).rows[0];
  ok(res.resolved_at !== null && res.resolved_by === T1, "la docente marca «Resuelto» y queda firmado");
  try { await asAnon(`select content_reports_today()`); ok(false, "anon NO debía contar reportes"); }
  catch { ok(true, "anon NO llama a content_reports_today"); }
}

// Memoria de respuestas (student_answers): solo lo propio, sin editar ni borrar, y sin mover cifras.
{
  const ok = (cond, label) => { console.log(`${cond ? "✓" : "✗"} ${label}`); if (!cond) process.exitCode = 1; };
  const M1 = "00000000-0000-0000-0000-000000000a71";
  const M2 = "00000000-0000-0000-0000-000000000a72";
  await run("alumnos de la memoria", `insert into auth.users (id, email) values ('${M1}', 'm1@x'), ('${M2}', 'm2@x');`);
  const add = (extra = "") => `insert into student_answers (exercise, sense_id, hit${extra ? ", error_kind, chosen, expected" : ""}) values ('escuchar', '${S}', ${extra ? `false, '${extra}', 'a', 'b'` : "true"})`;
  await expectOk("el alumno guarda un acierto (student_id lo pone la base)", M1, `${add()} returning id`);
  await expectOk("el alumno guarda un fallo con su tipo", M1, `${add("tone")} returning id`);
  await expectOk("Gramática guarda la consigna, sin palabra", M1, `insert into student_answers (exercise, item, hit, error_kind) values ('gramatica', 'mei-1', false, 'incorrect') returning id`);
  await expectFail("NO a nombre de otro", M1, `insert into student_answers (student_id, exercise, sense_id, hit) values ('${M2}', 'escuchar', '${S}', true) returning id`);
  await expectOk("Corregir mi chino guarda el punto y el tipo, sin la frase", M1, `insert into student_answers (exercise, sense_id, item, hit, error_kind, expected) values ('corregir', '${S}', 'orden-tiempo', false, 'order', '今天 + 去') returning id`);
  await expectFail("un fallo sin tipo: rechazado", M1, `insert into student_answers (exercise, sense_id, hit) values ('escuchar', '${S}', false) returning id`);
  await expectFail("un tipo de error inventado: rechazado", M1, `${add("raro")} returning id`);
  await expectFail("sin palabra ni consigna: rechazado", M1, `insert into student_answers (exercise, hit) values ('escuchar', true) returning id`);
  await expectOk("lee las suyas", M1, `select id from student_answers`);
  await expectFail("otro alumno NO las ve", M2, `select id from student_answers`);
  await expectFail("la docente NO las ve", T1, `select id from student_answers`);
  await expectFail("no se editan", M1, `update student_answers set hit = true returning id`);
  await expectFail("no se borran", M1, `delete from student_answers returning id`);
  const home = (await as(M1, `select words_practiced, words_known, hard_count from student_home_stats()`)).rows[0];
  ok(home.words_practiced === 0 && home.words_known === 0 && home.hard_count === 0, "la memoria no mueve las cifras del inicio");
}

// Clase de hoy (20261228010000): cada quien la suya, sin tocar el plan, y una abierta por día.
{
  const ok = (cond, label) => { console.log(`${cond ? "✓" : "✗"} ${label}`); if (!cond) process.exitCode = 1; };
  const K1 = "00000000-0000-0000-0000-000000000d71";
  const K2 = "00000000-0000-0000-0000-000000000d72";
  await run("alumnos de la clase", `insert into auth.users (id, email) values ('${K1}', 'k1@x'), ('${K2}', 'k2@x');`);
  // Arriba se dieron todos los permisos sobre todas las tablas: aquí mandan los de la migración, tal como están escritos.
  const migration = readFileSync(new URL("../../supabase/migrations/20261228010000_clase_de_hoy.sql", import.meta.url), "utf8");
  await db.exec(migration.match(/^(?:revoke|grant) .*on student_classes .*;$/gm).join("\n"));
  const check = readFileSync(new URL("../../supabase/migrations/20261228080000_comprobar.sql", import.meta.url), "utf8");
  await db.exec(check.match(/^grant .*on student_classes .*;$/gm).join("\n"));
  const open = `insert into student_classes (minutes, plan) values (30, '{"version": 1}') returning id`;
  const id = (await as(K1, open)).rows[0].id;
  ok(Boolean(id), "el alumno empieza su clase (student_id y día los pone la base)");
  await expectFail("NO una segunda abierta el mismo día", K1, open);
  await expectFail("NO de 45 minutos", K2, `insert into student_classes (minutes, plan) values (45, '{}') returning id`);
  await expectFail("NO a nombre de otro", K2, `insert into student_classes (student_id, minutes, plan) values ('${K1}', 30, '{}') returning id`);
  await expectFail("NO elige el día", K2, `insert into student_classes (day, minutes, plan) values ('2020-01-01', 30, '{}') returning id`);
  await expectFail("NO guarda un plan enorme", K2, `insert into student_classes (minutes, plan) values (30, jsonb_build_object('x', repeat('a', 50000))) returning id`);
  await expectOk("avanza su clase", K1, `update student_classes set block = 1, active_ms = 5000 where id = '${id}' returning id`);
  await expectOk("«¿Ya las sabes?» completa su plan", K1, `update student_classes set plan = '{"version": 1, "blocks": []}' where id = '${id}' returning id`);
  await expectFail("NO con un plan enorme", K1, `update student_classes set plan = jsonb_build_object('x', repeat('a', 50000)) where id = '${id}' returning id`);
  await expectFail("NO cambia el plan de otro", K2, `update student_classes set plan = '{}' where id = '${id}' returning id`);
  await expectFail("NO cambia de día ni de duración", K1, `update student_classes set minutes = 60 where id = '${id}' returning id`);
  await expectFail("NO borra la clase", K1, `delete from student_classes where id = '${id}' returning id`);
  await expectFail("otro alumno NO la ve", K2, `select id from student_classes`);
  await expectFail("otro alumno NO la avanza", K2, `update student_classes set block = 2 where id = '${id}' returning id`);
  await expectFail("la docente NO la ve", T1, `select id from student_classes`);
  const answer = `insert into student_answers (exercise, sense_id, hit, class_id) values ('escuchar', '${S}', true, '${id}') returning id`;
  await expectOk("la respuesta guarda en qué clase se dio", K1, answer);
  await expectFail("NO en la clase de otro", K2, answer);
  await expectOk("guarda lo que respondió en «¿Ya las sabes?»", K1, `insert into student_answers (exercise, sense_id, hit, error_kind, class_id) values ('comprobar', '${S}', false, 'gave_up', '${id}') returning id`);
  await expectOk("guarda su nivel de partida", K1, `insert into student_settings (student_id, start_level) values ('${K1}', 2) returning student_id`);
  await expectFail("NO un nivel que no existe", K1, `update student_settings set start_level = 4 where student_id = '${K1}' returning student_id`);
  await expectOk("terminada la primera, abre otra", K1, `update student_classes set finished_at = now() where id = '${id}' returning id`);
  await expectOk("segunda clase del día", K1, open);
  for (let i = 0; i < 8; i++) {
    await as(K1, `update student_classes set finished_at = now() where finished_at is null`);
    await as(K1, open);
  }
  await as(K1, `update student_classes set finished_at = now() where finished_at is null`);
  await expectFail("la undécima clase del día: rechazada", K1, open);
  await expectOk("el tope es de cada alumno", K2, open);
}

// Corregir mi chino (20261227050000): techo y tope propios; liberar gasto exige el token del servidor.
{
  const ok = (cond, label, extra = "") => { console.log(`${cond ? "✓" : "✗"} ${label}${extra ? " " + extra : ""}`); if (!cond) process.exitCode = 1; };
  const C1 = "00000000-0000-0000-0000-000000000c71";
  const C2 = "00000000-0000-0000-0000-000000000c72";
  await run("alumnos de Corregir", `insert into auth.users (id, email) values ('${C1}', 'c1@x'), ('${C2}', 'c2@x');`);
  const spend = async () => (await db.query(`select committed_usd::float8 as c, usd::float8 as u, calls from correction_ai_spend`)).rows[0];
  const reserve = async (who) => (await as(who, `select correction_ai_reserve()::text as r`)).rows[0].r;
  try { await asAnon(`select correction_ai_reserve()`); ok(false, "anon NO debía reservar"); } catch { ok(true, "anon NO llama a correction_ai_reserve"); }
  let n = 0;
  for (let i = 0; i < 101; i++) if (await reserve(C1)) n++;
  ok(n === 100, "Corregir deja 100 frases al día por alumno", `(${n})`);
  const day = await reserve(C2);
  ok(typeof day === "string" && Math.abs((await spend()).c - 101 * 0.00502) < 1e-6, "cada reserva aparta el peor caso, y la rechazada no aparta nada");
  await expectFail("el alumno NO lee el gasto", C1, `select day from correction_ai_spend`);
  await expectFail("el alumno NO se borra la cuenta del día", C1, `delete from correction_ai_usage returning day`);
  for (const [name, t] of [["falso", "'falso'"], ["vacío", "null"]]) {
    try { await as(C1, `select correction_ai_settle(${t}, '${day}', 1, 1, 0)`); ok(false, `settle con token ${name} debía fallar`); }
    catch (e) { ok(/no autorizado/.test(e.message), `un alumno NO libera gasto con el token ${name}`); }
  }
  const secret = process.env.GRAMMAR_AI_SECRET;
  if (secret) {
    const before = await spend();
    await as(C2, `select correction_ai_settle('${secret.replace(/'/g, "''")}', '${day}', 800, 200, 0.0006)`);
    const after = await spend();
    ok(Math.abs(before.c - after.c - (0.00502 - 0.0006)) < 1e-6 && Math.abs(after.u - 0.0006) < 1e-6 && after.calls === 1, "con el token, la reserva se cambia por el gasto real");
  } else console.log("· Sin GRAMMAR_AI_SECRET: no se prueba el ajuste del gasto");
  await db.exec(`update correction_ai_spend set committed_usd = 0.996`);
  ok((await reserve(C2)) === null, "si la reserva pasaría de USD 1, nadie reserva");
  ok((await as(C2, `select grammar_ai_reserve() as r`)).rows[0].r !== undefined, "el tope de Corregir no toca el de Gramática");
}

// Preguntar en la ficha (20261228030000): caché compartido que solo escribe el servidor, techo y tope propios.
{
  const ok = (cond, label, extra = "") => { console.log(`${cond ? "✓" : "✗"} ${label}${extra ? " " + extra : ""}`); if (!cond) process.exitCode = 1; };
  const Q1 = "00000000-0000-0000-0000-000000000f71";
  const Q2 = "00000000-0000-0000-0000-000000000f72";
  await run("alumnos de Preguntar", `insert into auth.users (id, email) values ('${Q1}', 'q1@x'), ('${Q2}', 'q2@x');`);
  const KEY = "a".repeat(64);
  const spend = async () => (await db.query(`select committed_usd::float8 as c, usd::float8 as u, calls from word_question_spend`)).rows[0];
  const reserve = async (who) => (await as(who, `select word_question_reserve()::text as r`)).rows[0].r;
  const settle = (who, token, day) => as(who, `select word_question_settle(${token}, '${day}', 800, 200, 0.0006, '${KEY}', 108, '¿了 es el pasado?', '{"text":"No.","examples":[],"sure":true}'::jsonb, 'x')`);
  for (const fn of ["word_question_reserve()", `word_question_lookup('${KEY}')`]) {
    try { await asAnon(`select ${fn}`); ok(false, `anon NO debía llamar a ${fn}`); } catch { ok(true, `anon NO llama a ${fn.split("(")[0]}`); }
  }
  let n = 0;
  for (let i = 0; i < 41; i++) if (await reserve(Q1)) n++;
  ok(n === 40, "Preguntar deja 40 preguntas nuevas al día por alumno", `(${n})`);
  const day = await reserve(Q2);
  ok(typeof day === "string" && Math.abs((await spend()).c - 41 * 0.00476) < 1e-6, "Preguntar: cada reserva aparta el peor caso, y la rechazada nada");
  for (const [name, t] of [["falso", "'falso'"], ["vacío", "null"]]) {
    try { await settle(Q1, t, day); ok(false, `settle de Preguntar con token ${name} debía fallar`); }
    catch (e) { ok(/no autorizado/.test(e.message), `un alumno NO guarda respuestas con el token ${name}`); }
  }
  await expectFail("un alumno NO escribe en el caché", Q1, `insert into word_question_answers (key, source_order, question, answer) values ('${KEY}', 1, 'x', '{}') returning key`);
  await run("una respuesta en el caché", `insert into word_question_answers (key, source_order, question, answer) values ('${"b".repeat(64)}', 1, 'x', '{"text":"sí"}');`);
  ok((await as(Q2, `select word_question_lookup('${"b".repeat(64)}') as r`)).rows[0].r?.text === "sí", "un alumno recibe la respuesta guardada si sabe la huella");
  await expectFail("un alumno NO lista las preguntas de otros", Q1, `select key from word_question_answers`);
  await expectFail("un alumno NO borra respuestas", Q1, `delete from word_question_answers returning key`);
  await expectFail("un alumno NO lee el gasto de Preguntar", Q1, `select day from word_question_spend`);
  await expectFail("un alumno NO se borra la cuenta de Preguntar", Q1, `delete from word_question_usage returning day`);
  await expectOk("la docente borra una respuesta mala", T1, `delete from word_question_answers returning key`);
  const secret = process.env.GRAMMAR_AI_SECRET;
  if (secret) {
    const before = await spend();
    await settle(Q2, `'${secret.replace(/'/g, "''")}'`, day);
    const after = await spend();
    ok(Math.abs(before.c - after.c - (0.00476 - 0.0006)) < 1e-6 && Math.abs(after.u - 0.0006) < 1e-6, "Preguntar: con el token, la reserva se cambia por el gasto real");
    ok((await as(Q1, `select word_question_lookup('${KEY}') as r`)).rows[0].r?.text === "No.", "y la respuesta queda para todos");
  } else console.log("· Sin GRAMMAR_AI_SECRET: no se prueba guardar la respuesta");
  await db.exec(`update word_question_spend set committed_usd = 0.996`);
  ok((await reserve(Q2)) === null, "Preguntar: si la reserva pasaría de USD 1, nadie reserva");
  await as(Q1, `insert into content_reports (exercise, item_id, question, expected, correct, reason) values ('preguntar', '108', '了 · ¿es el pasado?', 'No.', false, 'wrong_answer')`);
  ok((await db.query(`select 1 from content_reports where exercise = 'preguntar'`)).rows.length === 1, "Preguntar admite reportes");
}
