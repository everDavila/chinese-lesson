"use client";

import "./ficha-estudio.css";
import { useState } from "react";
import { Highlighted, Piece, buildFormula } from "@/components/present/card-back";
import type { Lesson } from "@/lib/lesson-types";
import { categoryLabel, studentLabels } from "@/lib/student-labels";
import { cn } from "@/lib/utils";
import { AskWord } from "./ask-word";
import { ExplainWord } from "./explain-word";
import { ExampleSentence } from "./practice/example-sentence";
import { NotebookCells, NotebookSay } from "./practice/notebook";
import { SentenceBookmarkButton } from "./sentence-bookmark-button";
import { ToneText } from "./tone-text";

// Ficha de estudio del alumno: conocer una palabra nueva, con todo a la vista y
// sin giro ni valoración. La usan el ejercicio «Estudiar» y el prototipo
// /lab/tarjetas. El silencio del audio automático vive aquí también.

/** Un apartado plegado de la hoja. */
function Fold({ title, onToggle, children }: { title: React.ReactNode; onToggle?: React.ReactEventHandler<HTMLDetailsElement>; children: React.ReactNode }) {
  return (
    <details className="scroll-mt-4" onToggle={onToggle}>
      <summary><span>{title}</span><span className="fic-sign" aria-hidden /></summary>
      <div className="fic-body">{children}</div>
    </details>
  );
}

// Una sola hoja, orden fijo: lo esencial a la vista, el resto plegado (D48).
export function FichaEstudio({ item, favorites }: { item: Lesson["items"][number]; /** Frases guardadas del alumno: con ellas, cada frase lleva su corazón. */ favorites?: string[] }) {
  const [more, setMore] = useState(false);
  const labels = studentLabels("es");
  const { word, senseIndex } = item;
  const sense = word.senses[senseIndex];
  const otherSenses = word.senses.filter((_, i) => i !== senseIndex);
  const formulas = item.characters.flatMap((c) => buildFormula(c.char, c.info));
  const sentences = [...sense.sentences].sort((a, b) => Number(Boolean(b.master)) - Number(Boolean(a.master)));
  const [first, ...rest] = sentences;
  const cat = sense.category ? categoryLabel(sense.category, labels) : null;

  const heart = (key: string | undefined) => {
    const id = favorites && key?.startsWith("s:") ? key.slice(2) : null;
    return id && <SentenceBookmarkButton sentenceId={id} initial={favorites?.includes(id) ?? false} className="border-transparent bg-transparent" />;
  };
  const sentence = (sn: (typeof sentences)[number], label: string) => (
    <ExampleSentence notebook label={label} action={heart(sn.key)} word={{ hanzi: word.hanzi, pinyin: sense.pinyin, meaning: sense.meaning.es }} sentence={{ zh: sn.zh, pinyin: sn.pinyin, es: sn.es || sn.en || "", mark: sn.mark }} />
  );

  return (
    <div className="fic">
      <section className="fic-word" data-n={Array.from(word.hanzi).length}>
        <NotebookCells hanzi={word.hanzi} />
        <div className="fic-data">
          <div>
            <ToneText pinyin={sense.pinyin} colored className="fic-pinyin" />
            <p className="fic-meaning" data-long={sense.meaning.es.length > 44 || undefined}>{sense.meaning.es}</p>
            <p className="fic-level">
              {word.hsk ? `HSK ${word.hsk === 7 ? "7–9" : word.hsk}` : labels.noHsk}
              {cat && ` · ${cat}`}
            </p>
          </div>
          <NotebookSay text={word.hanzi} label="Escuchar la palabra" />
        </div>
      </section>

      {first && <div className="fic-line">{sentence(first, "Frase en contexto")}</div>}
      {rest.length > 0 && (
        <div>
          <button type="button" className="fic-toggle" aria-expanded={more} onClick={() => setMore(!more)}>
            {more ? "Ver menos frases" : `Ver más frases (${rest.length})`}
            <span className="fic-sign" aria-hidden />
          </button>
          {more && <ul>{rest.map((sn, i) => <li key={i} className="fic-line">{sentence(sn, `Otra frase ${i + 1}`)}</li>)}</ul>}
        </div>
      )}

      {item.order !== undefined && (
        <ExplainWord sheet order={item.order} hanzi={word.hanzi} written={sense.nuance && <Highlighted text={sense.nuance.es} keyword={word.hanzi} small />} />
      )}

      {formulas.length > 0 && (
        <Fold title={labels.howItsBuilt}>
          <div className="flex flex-wrap gap-x-10 gap-y-3">
            {formulas.map((f, i) => (
              <p key={`${i}-${f.char}`} className="flex items-start gap-x-2 font-hanzi text-3xl leading-none">
                <Piece char={f.char} pinyin={f.pinyin} />
                <span className="pt-[0.15em] text-[0.6em] text-muted-foreground">=</span>
                {f.parts.map((p, j) => (
                  <span key={j} className="flex items-start gap-x-2">
                    {j > 0 && <span className="pt-[0.15em] text-[0.6em] text-muted-foreground">+</span>}
                    <Piece char={p.char} pinyin={p.pinyin} className={cn(p.role === "semantic" && "text-radical", p.role === "phonetic" && "text-phonetic")} />
                  </span>
                ))}
              </p>
            ))}
          </div>
        </Fold>
      )}
      {/* Con número del temario, el matiz sale en «Explicar». */}
      {sense.nuance && item.order === undefined && (
        <Fold title={labels.nuance}>
          <p className="leading-relaxed"><Highlighted text={sense.nuance.es} keyword={word.hanzi} small /></p>
        </Fold>
      )}
      {otherSenses.length > 0 && (
        <Fold title={labels.otherUses}>
          <ul className="space-y-2">{otherSenses.map((o, i) => <li key={i}>{o.meaning.es}</li>)}</ul>
        </Fold>
      )}
      {word.culturalNote && (
        <Fold title={labels.culturalNote}>
          <p className="leading-relaxed"><Highlighted text={word.culturalNote.es} keyword={word.hanzi} small /></p>
        </Fold>
      )}
      {/* Va al final y se abre hacia abajo: se sube a la vista para que la caja no quede bajo el pliegue. */}
      {item.order !== undefined && (
        <Fold onToggle={(e) => e.currentTarget.open && e.currentTarget.scrollIntoView({ block: "start" })} title={<>¿Tienes una duda sobre <span lang="zh-Hans" className="font-hanzi">{word.hanzi}</span>?</>}>
          <AskWord order={item.order} hanzi={word.hanzi} signedIn titled={false} />
        </Fold>
      )}
    </div>
  );
}


const MUTE_KEY = "renshi:alumno:estudio-silencio";
const muteListeners = new Set<() => void>();
// En el servidor cuenta como silenciado: no suena nada antes de leer la preferencia.
export const muteStore = {
  subscribe(cb: () => void) {
    muteListeners.add(cb);
    return () => void muteListeners.delete(cb);
  },
  snapshot() {
    try {
      return localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      return false;
    }
  },
  serverSnapshot: () => true,
  set(value: boolean) {
    try {
      localStorage.setItem(MUTE_KEY, value ? "1" : "0");
    } catch {}
    muteListeners.forEach((l) => l());
  },
};

