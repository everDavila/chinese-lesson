"use client";

import { useState } from "react";
import type { Lesson } from "@/lib/lesson-types";
import { ToneText } from "../tone-text";
import { WordSheet } from "./word-sheet";

/**
 * Palabras falladas a la primera, con su pinyin coloreado; nada si no hubo. Con `lesson`
 * cada una abre su ficha en contexto (WordSheet), sin salir del resultado.
 */
export function MissedWords({ misses, lesson }: { misses: readonly { id: string; hanzi: string; pinyin: string }[]; lesson?: Lesson }) {
  const [open, setOpen] = useState<number | null>(null);
  if (misses.length === 0) return null;
  // Mismo id que arma cada ejercicio: el del sentido o, en los ejemplos, `n` y su posición.
  const items = misses.flatMap((m) => lesson?.items.find((it, i) => (it.senseId ?? `n${i}`) === m.id) ?? []);
  if (items.length < misses.length) {
    return (
      <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2">
        {misses.map((m) => <li key={m.id}><Word word={m} /></li>)}
      </ul>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-wrap justify-center gap-2">
        {misses.map((m, i) => (
          <li key={m.id}>
            <button type="button" aria-haspopup="dialog" onClick={() => setOpen(i)} className="min-h-11 min-w-16 cursor-pointer rounded-xl border border-border bg-card px-3 py-2 transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
              <Word word={m} />
            </button>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">Toca una palabra para verla en una frase.</p>
      <WordSheet items={items} index={open} onIndexChange={setOpen} />
    </div>
  );
}

function Word({ word }: { word: { hanzi: string; pinyin: string } }) {
  return (
    <span className="flex flex-col items-center">
      <span lang="zh-Hans" className="font-hanzi text-3xl">{word.hanzi}</span>
      <ToneText pinyin={word.pinyin} colored className="text-sm" />
    </span>
  );
}
