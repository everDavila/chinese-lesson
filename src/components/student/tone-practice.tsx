"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { recordSessionTime } from "@/actions/student";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Lesson } from "@/lib/lesson-types";
import { speakChinese } from "@/lib/speech";
import { allRight, gradeTones, toneItem, TONES, type Tone, type ToneItem } from "@/lib/tone-quiz";
import { cn } from "@/lib/utils";
import { muteStore } from "./ficha-estudio";
import { ToneCurve } from "./tone-curves";
import { TONE_COLOR, ToneText } from "./tone-text";
import { usePracticeClock } from "./use-practice-clock";

// Ejercicio «Tonos»: se oye la palabra (con su significado como pista) y se
// elige el tono de cada sílaba sobre el pinyin sin marcas. Al comprobar se ve la
// palabra con su pinyin coloreado. No guarda avance por palabra: el tono no es lo
// mismo que reconocer la palabra, y mezclarlos movería el repaso sin motivo.
// Solo suma tiempo a la sesión (racha y meta). Texto en español mientras sea
// piloto, como los otros ejercicios.

const NAME: Record<Tone, string> = { 1: "primero, plano", 2: "segundo, sube", 3: "tercero, baja y sube", 4: "cuarto, baja", 5: "neutro" };

export function TonePractice({ lesson, signedIn = false }: { lesson: Lesson; signedIn?: boolean }) {
  const items = useMemo<ToneItem[]>(
    () =>
      lesson.items.flatMap((it, i) => {
        const sense = it.word.senses[it.senseIndex];
        const q = sense && toneItem({ id: it.senseId ?? `n${i}`, hanzi: it.word.hanzi, meaning: sense.meaning.es, pinyin: sense.pinyin });
        return q ? [q] : [];
      }),
    [lesson],
  );
  const [index, setIndex] = useState(0);
  const [given, setGiven] = useState<(Tone | null)[]>([]);
  const [checked, setChecked] = useState(false);
  const [missed, setMissed] = useState<ToneItem[]>([]);
  const [finished, setFinished] = useState(false);
  const muted = useSyncExternalStore(muteStore.subscribe, muteStore.snapshot, muteStore.serverSnapshot);
  const sessionId = useRef<string | null>(null);
  const saves = useRef<Promise<unknown>>(Promise.resolve());
  const { touch, activeMs } = usePracticeClock(() => {});

  const item = items[index] as ToneItem | undefined;

  // Al entrar en la palabra suena sola; la pausa evita que suene a medias si se pasa rápido.
  useEffect(() => {
    if (muted || finished || !item) return;
    const timer = setTimeout(() => speakChinese(item.hanzi), 400);
    return () => clearTimeout(timer);
  }, [item, muted, finished]);

  if (!item) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">No hay palabras para tonos aquí</h1>
        <p className="text-muted-foreground">Se saltan las que cambian de tono al hablar (como 你好 o 不是) y las de más de cuatro sílabas. Elige otra fuente.</p>
        <Link href="/estudiante" className={cn(buttonVariants())}>Elegir otra práctica</Link>
      </main>
    );
  }

  const count = items.length;
  const current = given.length === item.answer.length ? given : item.answer.map(() => null);
  const grade = gradeTones(item.answer, current);
  const ready = current.every((t) => t !== null);

  const toggleMute = () => {
    if (!muted && typeof window !== "undefined") window.speechSynthesis?.cancel();
    muteStore.set(!muted);
  };

  const choose = (syllable: number, tone: Tone) => {
    if (checked) return;
    touch();
    setGiven(current.map((t, i) => (i === syllable ? tone : t)));
  };

  const check = () => {
    touch();
    setChecked(true);
    if (!allRight(grade)) setMissed([...missed, item]);
    if (signedIn) {
      sessionId.current ??= crypto.randomUUID();
      const input = { sessionId: sessionId.current, activeMs: activeMs() };
      saves.current = saves.current.then(() => recordSessionTime(input)).catch(() => false);
    }
  };

  const next = () => {
    touch();
    if (index === count - 1) {
      setFinished(true);
      return;
    }
    setIndex(index + 1);
    setGiven([]);
    setChecked(false);
  };

  if (finished) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
        <h1 className="text-3xl font-semibold">¡Listo!</h1>
        <p className="text-muted-foreground">
          {count - missed.length} de {count} con todos los tonos bien.
          {missed.length > 0 ? " Estas conviene volver a oírlas:" : ""}
        </p>
        {missed.length > 0 && (
          <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            {missed.map((m) => (
              <li key={m.id} className="flex flex-col items-center">
                <span lang="zh-Hans" className="font-hanzi text-3xl">{m.hanzi}</span>
                <ToneText pinyin={m.pinyin} colored className="text-sm" />
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/estudiante" className={cn(buttonVariants())}>Elegir otra práctica</Link>
          <Link href="/" className={cn(buttonVariants({ variant: "ghost" }))}>Volver al inicio</Link>
        </div>
      </main>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-3 px-4 py-3 sm:px-6">
        <Link href="/estudiante" className={cn(buttonVariants({ variant: "ghost" }))}>Salir</Link>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="truncate text-center text-sm text-muted-foreground">{lesson.title}</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-border" role="progressbar" aria-label="Avance de la práctica" aria-valuemin={0} aria-valuemax={count} aria-valuenow={index + 1}>
            <div className="h-full bg-primary transition-[width]" style={{ width: `${((index + 1) / count) * 100}%` }} />
          </div>
        </div>
        <span className="text-sm tabular-nums text-muted-foreground">{index + 1} / {count}</span>
        <Button variant="outline" size="icon" aria-label="Escuchar la palabra" onClick={() => speakChinese(item.hanzi)}>
          <Volume2 />
        </Button>
        <Button
          variant={muted ? "outline" : "secondary"}
          aria-pressed={!muted}
          aria-label={muted ? "Activar el audio automático" : "Silenciar el audio automático"}
          onClick={toggleMute}
        >
          {muted && <VolumeX />} Auto
        </Button>
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 overflow-y-auto px-4 pb-4 sm:px-6">
        <h1 className="sr-only">Elige el tono de cada sílaba</h1>
        <div className="flex flex-col items-center gap-2 pt-4 text-center">
          {checked ? (
            <>
              <span lang="zh-Hans" className="font-hanzi text-5xl">{item.hanzi}</span>
              <ToneText pinyin={item.pinyin} colored className="text-xl" />
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Escucha y elige el tono de cada sílaba.</p>
          )}
          <p className="text-lg">{item.meaning}</p>
        </div>

        <div className="flex flex-col gap-4">
          {item.syllables.map((syllable, s) => (
            <fieldset key={s} className="flex items-center gap-3">
              <legend className="sr-only">Sílaba {s + 1}: {syllable}</legend>
              <span lang="zh-Latn" aria-hidden className="w-16 shrink-0 text-xl font-medium">{syllable}</span>
              <div className="grid flex-1 grid-cols-5 gap-2">
                {TONES.map((tone) => {
                  const on = current[s] === tone;
                  const isAnswer = item.answer[s] === tone;
                  return (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => choose(s, tone)}
                      disabled={checked}
                      aria-pressed={on}
                      aria-label={`Tono ${NAME[tone]}`}
                      className={cn(
                        "flex h-14 items-center justify-center rounded-xl border-2 transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                        !checked && (on ? "border-primary bg-primary/10 text-primary" : "border-border bg-card hover:bg-muted"),
                        checked && isAnswer && cn("border-primary bg-primary/10", TONE_COLOR[tone]),
                        checked && on && !isAnswer && "border-destructive bg-destructive/10 text-destructive",
                        checked && !on && !isAnswer && "border-border bg-card opacity-50",
                      )}
                    >
                      <ToneCurve tone={tone} className="h-6 w-8" />
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>

        {checked && (
          <p className={cn("text-center font-medium", allRight(grade) ? "text-primary" : "text-destructive")} aria-live="polite">
            {allRight(grade) ? "¡Bien!" : `${grade.filter(Boolean).length} de ${grade.length} sílabas bien. Mira el tono correcto marcado.`}
          </p>
        )}
      </main>
      <div className="sticky bottom-0 z-10 border-t border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center px-4 py-3 sm:px-6">
          {checked ? (
            <Button size="lg" className="flex-1" onClick={next}>{index === count - 1 ? "Terminar" : "Siguiente palabra"}</Button>
          ) : (
            <Button size="lg" className="flex-1" onClick={check} disabled={!ready}>Comprobar</Button>
          )}
        </div>
      </div>
    </div>
  );
}
