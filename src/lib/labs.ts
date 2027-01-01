// Registro del laboratorio (/lab). Regla en REGLAS-DESARROLLO.md: todo
// experimento vive en /lab/<slug>, se publica para que otros lo vean y se
// queda aquí aunque se implemente; solo cambia su estado. Cada versión que se
// probó suma una entrada a su historia (no los ajustes menores): la página la
// muestra como línea de tiempo y el índice ordena por la más reciente.
export type LabStatus = "testing" | "implemented";

export type LabEvent = {
  date: string;
  /** Texto en messages/*.json → Lab.items.<slug>.history.<id>. */
  id: string;
  /** Este paso lo llevó a Renshi (cambia la etiqueta a «Implementado»). */
  implemented?: boolean;
};

export type Lab = {
  slug: string;
  /** Dónde se usa dentro de Renshi, si ya se implementó. */
  usedIn?: string;
  /** La página trae su propia cabecera (p. ej. la maqueta de la portada): la franja se queda, la barra de Lab no. */
  ownNav?: boolean;
  history: LabEvent[];
};

// Textos en messages/*.json → Lab.items.<slug>.{title,summary,history}.
const REGISTRY: Lab[] = [
  {
    // Propuesta Aprender/Practicar (2027-01-01): la hoja de habilidades con el contenido a la vista encima; cada casilla
    // empieza con esas palabras. Los ejercicios son los de /estudiante.
    slug: "practicar-con",
    history: [{ date: "2027-01-01", id: "start" }],
  },
  {
    // Propuesta Aprender/Practicar (2027-01-01): aprender seis palabras nuevas en tres pasos (descubrir, comprender,
    // aplicar) con los ejercicios de Practicar y cierre propio de Aprender.
    slug: "aprende-guiado",
    history: [{ date: "2027-01-01", id: "start" }],
  },
  {
    // El alumno cuenta qué necesita y DeepSeek elige uno de los 100 temas; la clase la arman las reglas de siempre. Brief en
    // BRIEF-PIDE-TU-CLASE.md; temas e instrucciones en src/lib/class-topics.ts.
    slug: "pide-tu-clase",
    history: [{ date: "2026-12-31", id: "start" }],
  },
  {
    // Escenas cortas con metas: la IA hace de la otra persona y corrige al final. Brief en BRIEF-CONVERSA.md;
    // lógica en src/lib/conversa.ts, escenas en contenido/conversa/escenas.json.
    slug: "conversa",
    history: [{ date: "2026-12-28", id: "start" }],
  },
  {
    // Las tareas y el reloj del HSK 3 nuevo, a la mitad. Brief en BRIEF-SIMULACRO.md; preguntas en contenido/simulacro/piloto.json, lógica en src/lib/mock-exam.ts.
    slug: "simulacro",
    history: [{ date: "2026-12-28", id: "start" }],
  },
  {
    // Escalera de HSK 1 a 3 con palabras (leer y escuchar), sin IA; guarda el nivel de partida de «Clase de hoy».
    // Brief en BRIEF-PRUEBA-DE-NIVEL.md; lógica en src/lib/placement.ts.
    slug: "prueba-de-nivel",
    history: [{ date: "2026-12-28", id: "start" }],
  },
  {
    // La sesión del día decidida por reglas y con los ejercicios de siempre. Brief en BRIEF-CLASE-DE-HOY.md;
    // reglas en src/lib/class-plan.ts, datos en class-data.ts.
    slug: "clase",
    history: [{ date: "2026-12-27", id: "start" }, { date: "2026-12-31", id: "frases" }],
  },
  {
    // Separar en palabras una oración seguida. Brief en BRIEF-RECONOCE-LAS-PALABRAS.md; cortes en contenido/cortes/, lógica en src/lib/cuts.ts.
    slug: "reconoce-las-palabras",
    history: [{ date: "2026-12-27", id: "start" }, { date: "2026-12-28", id: "bloques" }],
  },
  {
    // Una frase propia con dos palabras de la tanda, corregida por DeepSeek. Brief en
    // BRIEF-CORREGIR-MI-CHINO.md; lógica en src/lib/free-correction.ts y correction-tasks.ts.
    slug: "corregir-mi-chino",
    history: [{ date: "2026-12-27", id: "start" }],
  },
  {
    // Qué cambió en la semana, sin IA. Brief en BRIEF-RESUMEN-SEMANAL.md; lógica en src/lib/weekly-summary.ts.
    slug: "resumen-semanal",
    history: [{ date: "2026-12-27", id: "start" }],
  },
  {
    // Oír lo que te dicen, elegir la respuesta que tiene sentido y seguir la conversación. Brief en BRIEF-RESPONDE.md; diálogos en contenido/dialogos/.
    slug: "responde",
    history: [{ date: "2026-12-27", id: "start" }, { date: "2026-12-27", id: "voz" }, { date: "2026-12-28", id: "conversacion" }, { date: "2026-12-29", id: "dialogo" }],
  },
  {
    // Leer una historia corta y contestar tres preguntas. Brief en BRIEF-LEE-TEXTOS.md; textos en contenido/lecturas/.
    slug: "lee-un-texto",
    history: [{ date: "2026-12-27", id: "start" }, { date: "2026-12-27", id: "ayudas" }, { date: "2026-12-27", id: "preguntas" }, { date: "2026-12-27", id: "niveles" }, { date: "2026-12-27", id: "textos" }],
  },
  {
    // «Habla»: leer la palabra en voz alta y comparar la voz propia. Brief en BRIEF-HABLA.md; lógica en src/lib/speak-word.ts.
    slug: "di-la-palabra",
    history: [{ date: "2026-12-27", id: "start" }],
  },
  {
    // Entender de oído una frase entera. Brief en BRIEF-EJERCICIOS-NUEVOS.md; lógica en src/lib/listen-sentence.ts.
    slug: "escucha-la-frase",
    usedIn: "/estudiante",
    history: [
      { date: "2026-12-27", id: "start" },
      { date: "2026-12-27", id: "practicar", implemented: true },
    ],
  },
  {
    // Recordar la palabra y escribirla como en un teclado chino. Mismo brief; lógica en src/lib/type-word.ts.
    slug: "teclea-la-palabra",
    usedIn: "/estudiante",
    history: [
      { date: "2026-12-27", id: "start" },
      { date: "2026-12-27", id: "practicar", implemented: true },
    ],
  },
  {
    // Práctica «¿Cómo se lee?» (antes «Sonidos»): lectura hanzi ↔ pinyin. Lógica en src/lib/sounds.ts;
    // en Practicar (Fonética) desde 2026-12-26. Dirección visual: design/practicar/DIRECCION-VISUAL.md.
    slug: "sonidos",
    usedIn: "/estudiante",
    history: [
      { date: "2026-12-13", id: "start" },
      { date: "2026-12-13", id: "rediseno" },
      { date: "2026-12-26", id: "practicar", implemented: true },
    ],
  },
  {
    // Juego de hablar sobre «Dilo en chino». Brief en BRIEF-LA-ULTIMA-PUERTA.md; lógica en src/lib/last-door.ts.
    slug: "la-ultima-puerta",
    history: [{ date: "2026-12-12", id: "start" }],
  },
  {
    // Evaluación de pronunciación con Azure: lógica en src/lib/speaking-check.ts, envío en src/actions/pronunciation.ts.
    slug: "hablar",
    history: [{ date: "2026-12-12", id: "start" }],
  },
  {
    slug: "portada",
    usedIn: "/",
    ownNav: true,
    history: [
      { date: "2026-12-10", id: "start" },
      { date: "2026-12-10", id: "real", implemented: true },
    ],
  },
  {
    // Rediseño de Cazador de tonos. Las cuatro primeras entradas son de la MAQUETA (sin código);
    // «piloto» es el primer juego programado.
    slug: "la-radio",
    history: [
      { date: "2026-12-09", id: "start" },
      { date: "2026-12-09", id: "voz" },
      { date: "2026-12-09", id: "xiaomo" },
      { date: "2026-12-09", id: "niveles" },
      { date: "2026-12-09", id: "piloto" },
      { date: "2026-12-09", id: "mensaje" },
    ],
  },
  {
    slug: "cazador-tonos",
    history: [
      { date: "2026-12-08", id: "start" },
      { date: "2026-12-08", id: "sonido" },
      { date: "2026-12-08", id: "anillo" },
      { date: "2026-12-08", id: "escucha" },
      { date: "2026-12-08", id: "arrastre" },
      // Su evolución es «La radio de Xiaomo» (/lab/la-radio); este piloto se queda como estaba, para comparar.
      { date: "2026-12-09", id: "radio" },
    ],
  },
  {
    slug: "arte-temas",
    history: [{ date: "2026-12-09", id: "start" }],
  },
  {
    slug: "xiaomo",
    history: [
      { date: "2026-12-07", id: "start" },
      { date: "2026-12-07", id: "v081" },
      { date: "2026-12-07", id: "v09" },
    ],
  },
  {
    slug: "emparejar",
    usedIn: "/estudiante",
    history: [
      { date: "2026-11-17", id: "start" },
      { date: "2026-12-07", id: "app", implemented: true },
    ],
  },
  {
    slug: "quiz",
    usedIn: "/estudiante",
    history: [
      { date: "2026-11-17", id: "start" },
      { date: "2026-11-17", id: "contexto" },
      { date: "2026-12-07", id: "app", implemented: true },
    ],
  },
  {
    slug: "tarjetas",
    usedIn: "/estudiante",
    history: [
      { date: "2026-11-17", id: "start" },
      { date: "2026-12-07", id: "app", implemented: true },
    ],
  },
  {
    slug: "estudiante",
    usedIn: "/estudiante",
    history: [
      { date: "2026-10-24", id: "start" },
      { date: "2026-12-07", id: "app", implemented: true },
    ],
  },
  {
    slug: "radicales",
    history: [
      { date: "2026-10-24", id: "start" },
    ],
  },
  {
    slug: "escritura",
    usedIn: "/estudiante",
    history: [
      { date: "2026-10-12", id: "start" },
      { date: "2026-12-07", id: "app", implemented: true },
    ],
  },
  {
    slug: "gramatica",
    usedIn: "/estudiante",
    history: [
      { date: "2026-10-19", id: "start" },
      { date: "2026-12-07", id: "app", implemented: true },
      { date: "2026-12-27", id: "ia" },
    ],
  },
  {
    // «Traza la pieza»: escribir a mano la pieza de gramática que falta. Lógica en src/lib/grammar-trace.ts;
    // brief en BRIEF-GRAMATICA-NIVELES.md.
    slug: "gramatica-trazo",
    history: [{ date: "2026-12-27", id: "start" }],
  },
  {
    // Ordena, Elige y Al revés de HSK 1 sobre contenido/gramatica/hsk-1.json (en borrador).
    slug: "gramatica-niveles",
    history: [{ date: "2026-12-27", id: "start" }, { date: "2026-12-27", id: "descompon" }, { date: "2026-12-27", id: "estructura" }, { date: "2026-12-27", id: "hsk-2-3" }, { date: "2026-12-27", id: "temas" }, { date: "2026-12-28", id: "seis-puntos" }],
  },
  {
    slug: "frases",
    history: [
      { date: "2026-10-20", id: "start" },
    ],
  },
  {
    slug: "tinta",
    usedIn: "/present",
    history: [
      { date: "2026-10-18", id: "start" },
      { date: "2026-10-18", id: "soft" },
      { date: "2026-10-19", id: "class", implemented: true },
    ],
  },
  {
    slug: "votacion",
    usedIn: "/live",
    history: [
      { date: "2026-10-11", id: "start", implemented: true },
      { date: "2026-10-12", id: "follows" },
      { date: "2026-10-12", id: "boxes" },
      { date: "2026-10-12", id: "panda" },
      { date: "2026-10-16", id: "connection" },
    ],
  },
];

/**
 * Ideas descartadas, a la vista por si alguien les da la vuelta. Cada una sale de un descarte
 * documentado (docs/PANEL-ALUMNO-IDEAS.md, IDEA.md); el título y el motivo van en
 * messages/*.json → Lab.discarded.<slug>. No tienen página propia: se listan en /lab, cada una
 * con su ancla (#descartada-<slug>) y un correo para proponer cómo rescatarla.
 */
export const DISCARDED: { slug: string; date: string }[] = [
  { slug: "historias", date: "2026-11-14" },
  { slug: "teclado-tonos", date: "2026-11-14" },
  { slug: "camara-trazo", date: "2026-11-14" },
  { slug: "clasificacion", date: "2026-11-14" },
  { slug: "recordatorio", date: "2026-11-14" },
  { slug: "fotos", date: "2026-10-10" },
];

const statusOf = (l: Lab): LabStatus => (l.history.some((e) => e.implemented) ? "implemented" : "testing");
const last = (l: Lab) => l.history[l.history.length - 1].date;

export type LabSummary = Lab & { status: LabStatus; since: string; updated: string; implementedOn?: string };

/** Los experimentos, del cambio más reciente al más antiguo. */
export const LABS: LabSummary[] = REGISTRY.map((l) => ({
  ...l,
  status: statusOf(l),
  since: l.history[0].date,
  updated: last(l),
  implementedOn: l.history.find((e) => e.implemented)?.date,
})).sort((a, b) => b.updated.localeCompare(a.updated));

export const labBySlug = (slug: string) => LABS.find((l) => l.slug === slug);
