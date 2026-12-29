import { recordAnswer } from "@/actions/answers";
import { markKnown, markStudied, recordPracticeEvent, type PracticeEventInput, type Skill } from "@/actions/student";
import { createOutbox, drain, type Job, type JobStore } from "./outbox-core";
import { noteHomeChange } from "./home-freshness";
import type { AnswerInput } from "./answer-memory";

// Enlace de la cola con el navegador: IndexedDB para que lo pendiente sobreviva a
// cerrar la app, y las server actions como envío. Si IndexedDB no está (modo
// privado de algún navegador), la cola vive en memoria: mejor eso que perder el intento.

const DB = "renshi";
const STORE = "outbox";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function idbStore(): JobStore {
  const db = openDb();
  const run = async <T,>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
    const tx = (await db).transaction(STORE, mode);
    return new Promise<T>((resolve, reject) => {
      const req = fn(tx.objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  };
  return {
    all: () => run("readonly", (s) => s.getAll() as IDBRequest<Job[]>),
    put: async (job) => void (await run("readwrite", (s) => s.put(job))),
    remove: async (id) => void (await run("readwrite", (s) => s.delete(id))),
  };
}

function memoryStore(): JobStore {
  const jobs = new Map<string, Job>();
  return { all: async () => [...jobs.values()], put: async (j) => void jobs.set(j.id, j), remove: async (id) => void jobs.delete(id) };
}

type KnownInput = { senseId: string; kind: "known" | "dismissed"; sessionId: string; skill: Skill };

// Una server action devuelve false si el servidor la rechazó y lanza si no hubo red.
async function send(job: Job): Promise<boolean> {
  if (job.kind === "studied") return markStudied(job.payload as Parameters<typeof markStudied>[0]);
  if (job.kind === "known") {
    const { senseId, kind, sessionId, skill } = job.payload as KnownInput;
    return markKnown(senseId, kind, sessionId, skill, { eventId: job.id, at: job.createdAt });
  }
  if (job.kind === "answer") return recordAnswer(job.payload as AnswerInput, job.id, job.createdAt);
  return recordPracticeEvent({ ...(job.payload as PracticeEventInput), eventId: job.id, at: job.createdAt });
}

let box: ReturnType<typeof createOutbox> | null = null;
function outbox() {
  box ??= createOutbox(typeof indexedDB === "undefined" ? memoryStore() : idbStore(), send);
  return box;
}

/** Vacía la cola si hay red. Entre pestañas, una sola a la vez (Web Locks, si existen). */
export async function flushOutbox(): Promise<void> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  try {
    const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
    if (locks) await locks.request("renshi-outbox", { ifAvailable: true }, async (lock) => void (lock && (await outbox().flush())));
    else await outbox().flush();
  } catch {
    // Sin red o sin almacenamiento: queda guardado y se reintenta en el próximo aviso.
  }
}

/** Espera a que salga lo pendiente mientras vaya avanzando. Devuelve si quedó vacía. */
export async function drainOutbox(): Promise<boolean> {
  // Sin internet no hay nada que esperar.
  if (typeof navigator !== "undefined" && navigator.onLine === false) return (await outbox().pending().catch(() => 0)) === 0;
  return drain(flushOutbox, () => outbox().pending().catch(() => 0));
}

/** Guarda un intento y lo manda en cuanto se pueda; el llamador no espera. */
export function enqueueEvent(input: Omit<PracticeEventInput, "eventId" | "at">): void {
  noteHomeChange(outbox().add("event", input).then(flushOutbox, () => {}));
}

/** Guarda «palabra vista» (idempotente en el servidor) y la manda en cuanto se pueda. */
export function enqueueStudied(input: Parameters<typeof markStudied>[0]): void {
  noteHomeChange(outbox().add("studied", input).then(flushOutbox, () => {}));
}

/** Guarda «Ya la sé» (o «no me la preguntes más») y lo manda en cuanto se pueda. */
export function enqueueKnown(input: KnownInput): void {
  noteHomeChange(outbox().add("known", input).then(flushOutbox, () => {}));
}

/** Guarda la respuesta en la memoria del alumno («Lo que te cuesta»). No cambia ninguna cifra del inicio. */
export function enqueueAnswer(input: AnswerInput): void {
  void outbox().add("answer", input).then(flushOutbox, () => {});
}
