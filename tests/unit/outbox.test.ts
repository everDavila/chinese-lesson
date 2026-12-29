import assert from "node:assert/strict";
import { test } from "node:test";
import { createOutbox, drain, MAX_TRIES, type Job, type JobStore } from "../../src/lib/outbox-core.ts";

const memory = (): JobStore & { jobs: Map<string, Job> } => {
  const jobs = new Map<string, Job>();
  return { jobs, all: async () => [...jobs.values()], put: async (j) => void jobs.set(j.id, j), remove: async (id) => void jobs.delete(id) };
};
let n = 0;
const clock = () => `2026-12-08T10:00:${String(n++).padStart(2, "0")}.000Z`;

test("lo guardado se envía en el orden en que ocurrió y se borra", async () => {
  const store = memory();
  const seen: string[] = [];
  const box = createOutbox(store, async (j) => (seen.push(j.id), true), clock);
  await box.add("event", {}, "b");
  await box.add("studied", {}, "a");
  const r = await box.flush();
  assert.deepEqual(seen, ["b", "a"]);
  assert.deepEqual(r, { sent: 2, dropped: 0, stopped: false });
  assert.equal(await box.pending(), 0);
});

test("sin red (el envío lanza) se detiene y no pierde ni cuenta nada", async () => {
  const store = memory();
  const box = createOutbox(store, async () => { throw new TypeError("Failed to fetch"); }, clock);
  await box.add("event", {}, "x");
  await box.add("event", {}, "y");
  const r = await box.flush();
  assert.equal(r.stopped, true);
  assert.equal(r.sent, 0);
  assert.equal(await box.pending(), 2);
  assert.ok([...store.jobs.values()].every((j) => j.tries === 0));
});

test("al volver la red se envía lo que quedó", async () => {
  const store = memory();
  let online = false;
  const box = createOutbox(store, async () => { if (!online) throw new Error("offline"); return true; }, clock);
  await box.add("event", {}, "x");
  await box.flush();
  assert.equal(await box.pending(), 1);
  online = true;
  const r = await box.flush();
  assert.equal(r.sent, 1);
  assert.equal(await box.pending(), 0);
});

test("un rechazo del servidor se cuenta y, tras el límite, se descarta sin bloquear al resto", async () => {
  const store = memory();
  const box = createOutbox(store, async (j) => j.id !== "malo", clock);
  await box.add("event", {}, "malo");
  await box.add("event", {}, "bueno");
  const first = await box.flush();
  assert.equal(first.sent, 1);
  assert.equal(store.jobs.get("malo")?.tries, 1);
  for (let i = 1; i < MAX_TRIES - 1; i++) await box.flush();
  assert.equal(await box.pending(), 1);
  const last = await box.flush();
  assert.equal(last.dropped, 1);
  assert.equal(await box.pending(), 0);
});

test("dos vaciados a la vez comparten una sola vuelta (no se envía dos veces)", async () => {
  const store = memory();
  let calls = 0;
  const box = createOutbox(store, async () => { calls++; await new Promise((r) => setTimeout(r, 10)); return true; }, clock);
  await box.add("event", {}, "x");
  const [a, b] = await Promise.all([box.flush(), box.flush()]);
  assert.equal(calls, 1);
  assert.equal(a, b);
});

test("esperar la cola: mientras avance no se rinde, aunque tarde", async () => {
  let left = 40;
  let ticks = 0;
  // Otra vuelta ya está enviando, una respuesta cada diez esperas (2 s de verdad).
  const ok = await drain(async () => {}, async () => left, async () => void (++ticks % 10 === 0 && left--));
  assert.equal(ok, false, "a los 45 s se rinde");
  assert.ok(left < 20);
  left = 15;
  assert.equal(await drain(async () => {}, async () => left, async () => void (++ticks % 10 === 0 && left--)), true);
});

test("esperar la cola: lo que el servidor rechaza no agota sus intentos", async () => {
  const store = memory();
  const box = createOutbox(store, async () => false, clock);
  await box.add("answer", {}, "r");
  const ok = await drain(async () => void (await box.flush()), box.pending, async () => {});
  assert.equal(ok, false);
  assert.ok((store.jobs.get("r")?.tries ?? MAX_TRIES) < MAX_TRIES);
});

test("esperar la cola: lo que entra durante una vuelta sale en la siguiente", async () => {
  const store = memory();
  const box = createOutbox(store, async (j) => (j.id === "a" && (await box.add("answer", {}, "b")), true), clock);
  await box.add("answer", {}, "a");
  assert.equal(await drain(async () => void (await box.flush()), box.pending, async () => {}), true);
});

test("lo que llega mientras se envía sale en la misma vuelta", async () => {
  const store = memory();
  const sent: string[] = [];
  const box: ReturnType<typeof createOutbox> = createOutbox(store, async (j) => {
    sent.push(j.id);
    // Mientras se envía la primera, el alumno responde otra y pide vaciar: comparte esta vuelta.
    if (j.id === "a") { await box.add("answer", {}, "b"); void box.flush(); }
    return true;
  }, clock);
  await box.add("answer", {}, "a");
  const r = await box.flush();
  assert.deepEqual(sent, ["a", "b"]);
  assert.equal(r.sent, 2);
  assert.equal(await box.pending(), 0);
});

test("lo de otra cuenta espera a su dueño: ni se envía, ni se cuenta como pendiente", async () => {
  const store = memory();
  let me: string | null = "ana";
  const sent: string[] = [];
  const box = createOutbox(store, async (j) => (sent.push(j.id), true), clock, undefined, () => me);
  await box.add("event", {}, "de-ana");
  me = null; // alguien está entrando
  await box.flush();
  me = "beto";
  await box.add("event", {}, "de-beto");
  assert.equal(await box.pending(), 1);
  await box.flush();
  assert.deepEqual(sent, ["de-beto"]);
  me = "ana";
  await box.flush();
  assert.deepEqual(sent, ["de-beto", "de-ana"]);
});

test("lo que el servidor retiene por falta de sesión no gasta intentos ni frena al resto", async () => {
  const store = memory();
  const box = createOutbox(store, async (j) => (j.id === "x" ? "held" : true), clock);
  await box.add("answer", {}, "x");
  await box.add("answer", {}, "y");
  for (let i = 0; i < MAX_TRIES + 1; i++) await box.flush();
  assert.equal(store.jobs.get("x")?.tries, 0);
  assert.equal(await box.pending(), 1);
});
