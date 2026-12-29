import { cn } from "@/lib/utils";

// La cuadrícula de dos ejes del Paso 0 (entender/producir × sonido/escritura).
// Sirve de puerta en la página de Lecturas y de figura dentro del capítulo. Bloque
// oscuro en los dos temas: el carbón y el dorado del modo oscuro de Renshi.

export type DimensionGridLabels = {
  understand: string;
  produce: string;
  sound: string;
  writing: string;
  listen: string;
  speak: string;
  read: string;
  write: string;
  /** Texto para lectores de pantalla: la cuadrícula descrita en una frase. */
  summary: string;
};

/** En el capítulo (solo en español, como el texto): cada casilla con su trampa en chino. */
export const DIMENSION_GRID_ES: DimensionGridLabels & { notes: [string, string, string, string] } = {
  understand: "Entender",
  produce: "Producir",
  sound: "Sonido",
  writing: "Escritura",
  listen: "Escuchar",
  speak: "Hablar",
  read: "Leer",
  write: "Escribir",
  summary: "Cuadrícula: con sonido, escuchar (entender) y hablar (producir); con escritura, leer (entender) y escribir (producir).",
  notes: ["Muchas palabras suenan igual: shì = 是 事 市", "Oír un tono no es decirlo", "Sin espacios; el pinyin no es hanzi", "A mano no es teclear"],
};

const axis = "text-[0.68rem] font-semibold tracking-[0.12em] uppercase text-[#D6AC69]";

export function DimensionGrid({ labels, notes, className }: { labels: DimensionGridLabels; notes?: readonly [string, string, string, string]; className?: string }) {
  const cells = [
    { label: labels.listen, tone: "sound" },
    { label: labels.speak, tone: "sound" },
    { label: labels.read, tone: "writing" },
    { label: labels.write, tone: "writing" },
  ] as const;
  const cell = (i: number) => (
    <span
      className={cn(
        "flex min-h-14 flex-col justify-center gap-1 rounded-xl border px-3 py-2.5",
        cells[i].tone === "sound" ? "border-[#B39AD0]/35 bg-[#B39AD0]/12" : "border-[#E0705F]/35 bg-[#E0705F]/12",
      )}
    >
      <span className={cn("font-display text-lg leading-tight font-semibold", cells[i].tone === "sound" ? "text-[#D9C9EA]" : "text-[#F2B1A6]")}>{cells[i].label}</span>
      {notes && <span className="text-xs leading-snug text-[#F5E9D6]/80">{withHanzi(notes[i])}</span>}
    </span>
  );
  return (
    <div role="img" aria-label={labels.summary} className={cn("grid grid-cols-[4.75rem_repeat(2,minmax(0,1fr))] gap-2 sm:grid-cols-[5.5rem_repeat(2,minmax(0,1fr))]", className)}>
      <span />
      <span className={cn(axis, "text-center")}>{labels.understand}</span>
      <span className={cn(axis, "text-center")}>{labels.produce}</span>
      <span className={cn(axis, "self-center")}>{labels.sound}</span>
      {cell(0)}
      {cell(1)}
      <span className={cn(axis, "self-center")}>{labels.writing}</span>
      {cell(2)}
      {cell(3)}
    </div>
  );
}

const CJK = /([㐀-鿿]+)/g;
function withHanzi(text: string) {
  return text.split(CJK).map((part, i) => (i % 2 === 1 ? <span key={i} lang="zh-Hans" className="font-hanzi">{part}</span> : part));
}

/** El bloque oscuro que envuelve la cuadrícula (página de Lecturas y capítulo). */
export const darkPanel = "rounded-3xl border border-[#D6AC69]/20 bg-[#191F23] text-[#F5E9D6] shadow-sm";
