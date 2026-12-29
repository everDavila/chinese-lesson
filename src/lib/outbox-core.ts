// Cola de envíos pendientes del alumno (lógica pura, sin navegador): lo que el
// alumno hace se guarda primero en el teléfono y se manda cuando hay red, así el
// juego no espera al servidor y no pierde nada sin conexión. El almacenamiento
// (IndexedDB) y el envío (server actions) se inyectan: ver outbox.ts.

export type Job = {
  /** Para un evento es también su id en la base: así un reintento no lo duplica. */
  id: string;
  kind: "event" | "studied" | "answer" | "known";
  payload: unknown;
  createdAt: string;
  /** Veces que el servidor lo rechazó (no cuenta la falta de red). */
  tries: number;
  /** La cuenta que lo hizo. Falta en lo guardado antes del 2026-12-29 y si no se sabía. */
  owner?: string;
};

export type JobStore = {
  all(): Promise<Job[]>;
  put(job: Job): Promise<void>;
  remove(id: string): Promise<void>;
};

/** true: guardado. false: el servidor lo rechazó. "held": no es de quien tiene la sesión; se queda sin contarlo. */
export type SendResult = boolean | "held";
/** Si lanza, no hubo red: se reintenta sin contarlo. */
export type Sender = (job: Job) => Promise<SendResult>;

export type FlushResult = { sent: number; dropped: number; stopped: boolean };

/** Tras tantos rechazos del servidor el envío se descarta: no va a mejorar solo. */
export const MAX_TRIES = 5;

export function createOutbox(
  store: JobStore,
  send: Sender,
  now: () => string = () => new Date().toISOString(),
  newId: () => string = () => crypto.randomUUID(),
  /** La cuenta de ahora: solo se envía y se espera lo suyo. */
  account: () => string | null = () => null,
) {
  let running: Promise<FlushResult> | null = null;
  const mine = async () => {
    const me = account();
    return (await store.all()).filter((j) => !j.owner || j.owner === me);
  };

  async function add(kind: Job["kind"], payload: unknown, id: string = newId()): Promise<Job> {
    const owner = account();
    const job: Job = { id, kind, payload, createdAt: now(), tries: 0, ...(owner ? { owner } : {}) };
    await store.put(job);
    return job;
  }

  // Lo que llega mientras se envía también sale en esta vuelta: quien lo añadió pidió vaciar la cola,
  // pero esa llamada comparte esta vuelta (o el candado entre pestañas la saltó). Cada envío se intenta
  // una vez por vuelta, así un rechazo no se repite en bucle.
  async function run(): Promise<FlushResult> {
    const tried = new Set<string>();
    let sent = 0;
    let dropped = 0;
    for (;;) {
      const jobs = (await mine()).filter((j) => !tried.has(j.id)).sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
      if (!jobs.length) return { sent, dropped, stopped: false };
      for (const job of jobs) {
        tried.add(job.id);
        let ok: SendResult;
        try {
          ok = await send(job);
        } catch {
          return { sent, dropped, stopped: true };
        }
        if (ok === "held") continue;
        if (ok) {
          await store.remove(job.id);
          sent++;
        } else if (job.tries + 1 >= MAX_TRIES) {
          await store.remove(job.id);
          dropped++;
        } else {
          await store.put({ ...job, tries: job.tries + 1 });
        }
      }
    }
  }

  /** Una sola vuelta a la vez: dos llamadas seguidas comparten la misma. */
  function flush(): Promise<FlushResult> {
    running ??= run().finally(() => {
      running = null;
    });
    return running;
  }

  const pending = async () => (await mine()).length;

  return { add, flush, pending };
}

/**
 * Espera a que la cola quede vacía. Con internet lento cada envío tarda, así que no hay un plazo fijo: se
 * rinde tras dos esperas seguidas sin que salga nada (unos 6 s), o a los 45 s. Tampoco insiste más: cada
 * rechazo del servidor gasta uno de los intentos del envío, y agotarlos lo borra.
 */
export async function drain(
  flush: () => Promise<void>,
  pending: () => Promise<number>,
  wait: () => Promise<void> = () => new Promise((r) => setTimeout(r, 200)),
): Promise<boolean> {
  let left = await pending();
  let waits = 0;
  for (let stuck = 0; left > 0 && stuck < 2 && waits < 225; ) {
    const before = left;
    // Si ya hay otra vuelta en marcha, vuelve enseguida: el avance se ve en la cola.
    await flush();
    left = await pending();
    for (let i = 0; i < 15 && left >= before; i++, waits++) {
      await wait();
      left = await pending();
    }
    stuck = left < before ? 0 : stuck + 1;
  }
  return left === 0;
}
