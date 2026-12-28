"use client";

import { useTransition } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { SentenceListeningGame } from "@/components/student/sentence-listening-game";
import { SpeakWordGame } from "@/components/student/speak-word-game";
import { TypeWordGame } from "@/components/student/type-word-game";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import type { Lesson } from "@/lib/lesson-types";
import type { SentenceQuestion } from "@/lib/listen-sentence";
import type { SentenceEntry } from "@/lib/practice-sentences";
import type { TypeQuestion } from "@/lib/type-word";
import { cn } from "@/lib/utils";

// Lo que rodea a «Escucha la frase», «Teclea la palabra» y «Habla» en el laboratorio: elegir el nivel y pedir
// otra tanda. El servidor arma cada tanda al azar; refrescar la página trae otra.

type Game = { kind: "listen"; questions: SentenceQuestion[] } | { kind: "type"; questions: TypeQuestion[] } | { kind: "speak"; words: SentenceEntry[] };

export function SentencePracticeLab({ level, levels, lesson, game }: { level: number; levels: readonly number[]; lesson: Lesson; game: Game }) {
  const pathname = usePathname();
  const router = useRouter();
  const [loading, startTransition] = useTransition();
  const key = lesson.items.map((it) => it.senseId).join();
  const more = (
    <Button size="lg" variant="outline" disabled={loading} onClick={() => startTransition(() => { router.refresh(); window.scrollTo({ top: 0 }); })}>
      {loading ? "Preparando…" : game.kind === "speak" ? "Otras 10 palabras" : "Otras 10 frases"}
    </Button>
  );
  return (
    <>
      <nav aria-label="Nivel" className="mx-auto flex w-full max-w-2xl gap-2 px-4 pt-3 sm:px-6">
        {levels.map((l) => (
          <Link key={l} href={`${pathname}?nivel=${l}`} aria-current={l === level ? "page" : undefined} className={cn(buttonVariants({ variant: l === level ? "secondary" : "ghost" }), "min-h-11 flex-1")}>
            HSK {l}
          </Link>
        ))}
      </nav>
      {/* La clave son las preguntas: con otra tanda, el juego empieza de cero. */}
      {game.kind === "listen" ? (
        <SentenceListeningGame key={key} lesson={lesson} questions={game.questions} more={more} />
      ) : game.kind === "speak" ? (
        <SpeakWordGame key={key} lesson={lesson} words={game.words} more={more} />
      ) : (
        <TypeWordGame key={key} lesson={lesson} questions={game.questions} more={more} />
      )}
    </>
  );
}
