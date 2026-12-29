import { CalligraphyGrid } from "@/components/hanzi/calligraphy-grid";
import { cn } from "@/lib/utils";

// El hanzi de la pregunta en casillas 米字格, una por carácter y pegadas como en
// un cuaderno: lo distingue de las respuestas, que van en botones lisos. Más
// pequeño que el de Escritura (aquí no se dibuja, solo se lee). La casilla se
// encoge con la longitud de la palabra para que quepa en 360 px.
/** `max`: lado máximo de cada celda (por defecto 4.5rem; más chico cuando la tarjeta se compacta). */
export function HanziCells({ hanzi, className, max = "4.5rem" }: { hanzi: string; className?: string; max?: string }) {
  const chars = Array.from(hanzi);
  const cell = `min(${max}, ${Math.floor(78 / chars.length)}vw)`;
  return (
    <div lang="zh-Hans" className={cn("flex justify-center", className)} style={{ ["--cell" as string]: cell }}>
      {chars.map((c, i) => (
        <CalligraphyGrid key={`${i}-${c}`} className={cn("bg-background/60", i > 0 && "-ml-px")}>
          <span className="font-hanzi flex items-center justify-center leading-none" style={{ width: "var(--cell)", height: "var(--cell)", fontSize: "calc(var(--cell) * 0.68)" }}>
            {c}
          </span>
        </CalligraphyGrid>
      ))}
    </div>
  );
}
