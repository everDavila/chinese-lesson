import { unbreakable, type ReadingLine } from "@/lib/reading";
import { cn } from "@/lib/utils";
import { ToneText } from "../tone-text";

// Chino palabra por palabra, para los ejercicios con textos propios («Lee un texto corto», «Responde»).

const HANZI = /(\p{Script=Han}+)/u;
/** Español con hanzi dentro, cada parte en su letra. */
export function Mixed({ text }: { text: string }) {
  return text.split(HANZI).map((part, i) => (i % 2 ? <span key={i} lang="zh-Hans" className="font-hanzi text-[1.1em]">{part}</span> : part));
}

export const NO_MARK: ReadonlySet<number> = new Set();

/** Las palabras de una oración, con su pinyin encima si está prendido. Sin `onTouch` (una opción) no se tocan, y lo marcado lo pinta la pantalla (`data-mark`). */
export function Words({ line, pinyin, marked = NO_MARK, selected = null, onTouch }: { line: ReadingLine; pinyin: boolean; marked?: ReadonlySet<number>; selected?: number | null; onTouch?: (piece: number) => void }) {
  return unbreakable(line).map((group) => (
    <span key={group[0]} className={cn("whitespace-nowrap", pinyin ? "inline-flex items-end align-bottom" : "inline-block")}>
      {group.map((i) => {
        // Verde, como la opción correcta: el rojizo es de la palabra tocada.
        const mark = marked.has(i) && "rounded-none bg-rating-3/25";
        if (!line.glosses[i]) return <span key={i} data-sign data-mark={marked.has(i) || undefined} className={cn("inline-block py-0.5", pinyin && "leading-tight", mark)}>{line.pieces[i]}</span>;
        const word = (
          <>
            {pinyin && <ToneText pinyin={line.pinyin[i]} colored className="font-sans text-xs leading-tight" />}
            <span className={cn(pinyin && "leading-tight")}>{line.pieces[i]}</span>
          </>
        );
        const stack = pinyin && "flex flex-col items-center px-0.5";
        if (!onTouch) return <span key={i} data-mark={marked.has(i) || undefined} className={cn(stack)}>{word}</span>;
        return (
          <button
            key={i}
            type="button"
            data-mark={marked.has(i) || undefined}
            aria-pressed={selected === i}
            onClick={() => onTouch(i)}
            className={cn("cursor-pointer rounded-sm py-0.5 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none", stack, mark || "transition-colors hover:bg-muted", selected === i && "bg-primary/20")}
          >
            {word}
          </button>
        );
      })}
    </span>
  ));
}
