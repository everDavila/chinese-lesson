import type { AiVerdict } from "@/lib/grammar-ai";
import type { AnswerTone } from "./answer-tone";

// Piezas del veredicto de la IA en Gramática, compartidas por el piloto /lab/gramatica y por
// Gramática en Practicar (cada uno las pone en su propia caja o panel).

/** Color del veredicto: verde, ámbar o rojo, como el resto de Practicar. */
export const AI_VERDICT_TONE: Record<AiVerdict, AnswerTone> = {
  right: "right",
  pattern: "partial",
  meaning: "partial",
  wrong: "wrong",
};

/** «Revisando tu frase…» mientras responde la IA. */
export function GrammarAiLoading({ className }: { className?: string }) {
  return (
    <p className={className ?? "flex items-center gap-2 rounded-lg border border-dashed border-primary px-3 py-2 text-sm"}>
      Revisando tu frase
      <span aria-hidden className="inline-flex gap-1">
        {[0, 150, 300].map((d) => (
          <span key={d} className="size-1.5 animate-pulse rounded-full bg-primary motion-reduce:animate-none" style={{ animationDelay: `${d}ms` }} />
        ))}
      </span>
    </p>
  );
}

/** La forma sugerida, salvo cuando la frase ya estaba bien. */
export function GrammarAiSuggested({ verdict, suggested }: { verdict: AiVerdict; suggested: string }) {
  if (verdict === "right" || !suggested) return null;
  return (
    <p>
      <span className="text-muted-foreground">Más cerca de lo que escribiste: </span>
      <span lang="zh-Hans" className="font-hanzi text-lg whitespace-nowrap">{suggested}</span>
    </p>
  );
}

/** «Revisada con IA · puede equivocarse» y el botón para marcarla, o «Revisada por el equipo». */
export function GrammarAiSource({ reviewed, disputed, onDispute }: { reviewed: boolean; disputed: boolean; onDispute: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 text-xs text-muted-foreground">
      <span>{reviewed ? "Revisada por el equipo" : "Revisada con IA · puede equivocarse"}</span>
      {!reviewed &&
        (disputed ? (
          <span>Gracias: la revisaremos.</span>
        ) : (
          <button type="button" className="min-h-11 underline underline-offset-2" onClick={onDispute}>
            ¿No estás de acuerdo?
          </button>
        ))}
    </div>
  );
}
