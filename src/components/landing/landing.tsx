"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BookOpen, Flame, Headphones, Languages, Layers, Link2, Music, PenLine, Play, RotateCcw, Type, Volume2 } from "lucide-react";
import { CalligraphyGrid } from "@/components/hanzi/calligraphy-grid";
import { StrokeArt, strokeTimings } from "@/components/hanzi/stroke-art";
import { Highlighted } from "@/components/present/card-back";
import { Checkbox } from "@/components/ui/checkbox";
import type { Bilingual, LessonItem, Sentence } from "@/lib/lesson-types";
import { studentLabels, type ContentLanguage } from "@/lib/student-labels";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";

// Piezas de la portada pública (nacieron el 2026-10-18 con la portada para profesoras; desde el
// 2026-12-10 las arma landing-audiences.tsx, la portada de tres públicos). Textos en messages/*.json ("Landing"); el
// contenido de 认识 (frases, matiz, nota) viene de la Lección de ejemplo y sale
// en español con la interfaz en español y en inglés con las demás, como los
// significados del resto de la app. Sin demo (base caída) quedan los textos y
// los botones. Fuentes y licencias en /creditos; pedir acceso, en el login.

// Botón principal de la portada: token primary de la identidad (rojo sello en
// claro, dorado en oscuro).
export const cta =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/85 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";
export const h2 = "font-hanzi text-[clamp(1.875rem,3.4vw,2.75rem)] leading-tight font-semibold";

/** Idioma del contenido según la interfaz: español en español; inglés en las demás. */
export function useContentLanguage(): ContentLanguage {
  return useLocale() === "es" ? "es" : "en";
}
export const pick = (text: Bilingual, lang: ContentLanguage) => text[lang] || text.es || text.en;

export function Eyebrow({ n, children }: { n: string; children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-3 text-xs font-medium tracking-widest text-muted-foreground uppercase">
      {n} / {children}
      <span className="h-px w-16 bg-border" />
    </p>
  );
}

// Texto largo cortado a dos líneas, con «Ver más» si no cabe (la nota
// cultural): el contenido no se recorta, solo se pliega.
export function ClampedText({ children }: { children: React.ReactNode }) {
  const t = useTranslations("Landing");
  const ref = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setOverflows(el.scrollHeight > el.clientHeight + 1));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <>
      <p ref={ref} className={cn(!open && "line-clamp-2")}>{children}</p>
      {(overflows || open) && (
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="mt-1 text-sm text-keyword-text underline-offset-4 hover:underline">
          {open ? t("less") : t("more")}
        </button>
      )}
    </>
  );
}

// La palabra en su cuadrícula, dibujándose con tinta china; con su pinyin,
// audio y significado debajo.
export function TracedWord({ item, cellClassName = "size-[min(40vw,13rem)]" }: { item: LessonItem; cellClassName?: string }) {
  const t = useTranslations("Landing");
  const lang = useContentLanguage();
  const labels = studentLabels(lang);
  const sense = item.word.senses[item.senseIndex];
  const [run, setRun] = useState(0);
  // Cada carácter empieza donde acaba el anterior, como en el anverso.
  const starts = item.characters.map((_, i, all) =>
    all.slice(0, i).reduce((acc, prev) => acc + (prev.strokes ? strokeTimings(prev.strokes, 1).end + 0.2 : 0), 0.4),
  );
  return (
    <div className="flex flex-col items-center gap-4">
      <div lang="zh-Hans" className="flex">
        {item.characters.map((c, i) =>
          c.strokes ? (
            <CalligraphyGrid key={`${i}-${c.char}-${run}`} paper className={cn("bg-card", i > 0 && "-ml-px")}>
              <div className={cn(cellClassName, "p-[6%]")}>
                <StrokeArt strokes={c.strokes} roles={c.info?.strokeRoles ?? []} mode="animate" tone="ink" ink startDelay={starts[i]} className="size-full" title={c.char} />
              </div>
            </CalligraphyGrid>
          ) : null,
        )}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-3">
        <p lang="zh-Latn" className="text-3xl">{sense.pinyin}</p>
        <button type="button" aria-label={labels.listenWord} onClick={() => speakChinese(item.word.hanzi)} className="rounded-md p-1.5 hover:bg-muted">
          <Volume2 className="size-5" />
        </button>
        <span className="text-xl text-muted-foreground">{pick(sense.meaning, lang)}</span>
      </div>
      <button type="button" onClick={() => setRun((r) => r + 1)} className="inline-flex items-center gap-2 text-sm text-keyword-text hover:underline">
        <RotateCcw className="size-4" /> {t("replay")}
      </button>
    </div>
  );
}

// Una frase como en la tarjeta: audio, pinyin y traducción a demanda.
export function SentencePreview({ sentence, keyword, index }: { sentence: Sentence; keyword: string; index: number }) {
  const lang = useContentLanguage();
  const labels = studentLabels(lang);
  const [pinyin, setPinyin] = useState(false);
  const [translation, setTranslation] = useState(index === 0);
  const toggle = "rounded-md border border-border p-1.5 hover:bg-muted aria-pressed:bg-muted aria-pressed:text-foreground";
  return (
    <li className="flex items-start gap-3 border-t border-border py-3 first:border-t-0">
      <span className="mt-1.5 text-xs text-muted-foreground">{index + 1}</span>
      <div className="min-w-0 flex-1">
        <p lang="zh-Hans" className="font-hanzi text-2xl"><Highlighted text={sentence.zh} keyword={keyword} /></p>
        {pinyin && <p lang="zh-Latn" className="text-muted-foreground">{sentence.pinyin}</p>}
        {translation && <p>{sentence[lang] || sentence.es}</p>}
      </div>
      <div className="flex shrink-0 gap-1.5">
        <button type="button" aria-label={labels.listenSentence} onClick={() => speakChinese(sentence.zh)} className={toggle}>
          <Volume2 className="size-4" />
        </button>
        <button type="button" aria-label={pinyin ? labels.hidePinyin : labels.showPinyin} aria-pressed={pinyin} onClick={() => setPinyin((v) => !v)} className={toggle}>
          <Type className="size-4" />
        </button>
        <button type="button" aria-label={translation ? labels.hideTranslation : labels.showTranslation} aria-pressed={translation} onClick={() => setTranslation((v) => !v)} className={toggle}>
          <Languages className="size-4" />
        </button>
      </div>
    </li>
  );
}

// El catálogo HSK como en la app (datos fijos de HSK 1): se puede marcar y
// desmarcar para entender la idea, sin llamar a la base.
const PREVIEW_ROWS = [
  { hanzi: "爱", pinyin: "ài", meaning: "rowAi" },
  { hanzi: "吃", pinyin: "chī", meaning: "rowChi" },
  { hanzi: "认识", pinyin: "rènshi", meaning: "rowRenshi" },
] as const;

export function CatalogPreview() {
  const t = useTranslations("Landing");
  const [checked, setChecked] = useState<Set<number>>(new Set([0, 2]));
  const toggle = (i: number, on: boolean) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (on) next.add(i);
      else next.delete(i);
      return next;
    });
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-lg">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-muted-foreground">
          <tr className="border-b border-border">
            <th className="w-8 py-2" />
            <th className="py-2 font-medium">{t("colWord")}</th>
            <th className="py-2 font-medium">{t("colPinyin")}</th>
            <th className="py-2 font-medium">{t("colMeaning")}</th>
          </tr>
        </thead>
        <tbody>
          {PREVIEW_ROWS.map((r, i) => (
            <tr key={r.hanzi} className={cn("border-b border-border last:border-b-0", checked.has(i) && "bg-muted/60")}>
              <td className="py-3">
                <Checkbox aria-label={t("select", { hanzi: r.hanzi })} checked={checked.has(i)} onCheckedChange={(on) => toggle(i, on)} />
              </td>
              <td lang="zh-Hans" className="py-3 font-hanzi text-xl">{r.hanzi}</td>
              <td lang="zh-Latn" className="py-3">{r.pinyin}</td>
              <td className="py-3 text-muted-foreground">{t(r.meaning)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <p className="mr-auto text-xs text-muted-foreground" aria-live="polite">{t("selected", { count: checked.size })}</p>
        <span className="rounded-lg border border-border px-3 py-1.5 text-sm">{t("saveLesson")}</span>
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm text-primary-foreground">
          <Play className="size-4" /> {t("present", { count: checked.size })}
        </span>
      </div>
    </div>
  );
}

// El celular de un alumno con la palabra para votar (mismos textos y emojis
// que /v, en el idioma de la interfaz); se puede tocar.
const EMOJI = ["😕", "😣", "🙂", "😎"];

export function PhonePreview({ item }: { item: LessonItem }) {
  const t = useTranslations("Landing");
  const tv = useTranslations("Vote");
  const ratings = tv.raw("ratings") as string[];
  const sense = item.word.senses[item.senseIndex];
  const [vote, setVote] = useState<number | null>(2);
  return (
    <div className="mx-auto w-72 rounded-[2.25rem] border-[10px] border-[oklch(0.18_0.01_240)] bg-background p-5 text-foreground shadow-2xl">
      <div className="flex items-center justify-between text-sm">
        <span lang="zh-Hans" className="font-hanzi text-lg">认识</span>
        <span className="font-mono text-xs tracking-widest text-muted-foreground">BA5BX4</span>
      </div>
      <p lang="zh-Hans" className="mt-4 text-center font-hanzi text-6xl">{item.word.hanzi}</p>
      <p lang="zh-Latn" className="text-center text-lg text-muted-foreground">{sense.pinyin}</p>
      <p className="mt-4 text-center font-medium">{tv("question")}</p>
      <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label={t("voteDemo")}>
        {ratings.map((label, i) => (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={vote === i}
            onClick={() => setVote(vote === i ? null : i)}
            className={cn(
              "flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-border bg-card text-sm transition-colors",
              vote === i && "border-rating-3 bg-rating-3/30 font-semibold",
            )}
          >
            <span className="text-2xl" aria-hidden>{EMOJI[i]}</span>
            {label}
          </button>
        ))}
      </div>
      <p className="mt-3 text-center text-xs text-muted-foreground">{vote !== null ? t("voteSaved") : " "}</p>
    </div>
  );
}

// El espacio del alumno en pequeño (datos de ejemplo, sin llamar a la base):
// meta diaria, racha, palabras por repasar y los seis ejercicios.
const EXERCISES = [
  { key: "exStudy", Icon: BookOpen },
  { key: "exReview", Icon: Layers },
  { key: "exWrite", Icon: PenLine },
  { key: "exTones", Icon: Music },
  { key: "exMatch", Icon: Link2 },
  { key: "exListen", Icon: Headphones },
] as const;

export function StudyPreview() {
  const t = useTranslations("Landing");
  const R = 26;
  const C = 2 * Math.PI * R;
  const done = 12;
  const goal = 20;
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-lg">
      <div className="flex flex-wrap items-center gap-4">
        <svg viewBox="0 0 64 64" className="size-16 shrink-0 -rotate-90" aria-hidden>
          <circle cx="32" cy="32" r={R} fill="none" strokeWidth="7" className="stroke-border" />
          <circle cx="32" cy="32" r={R} fill="none" strokeWidth="7" strokeLinecap="round" className="stroke-primary" strokeDasharray={C} strokeDashoffset={C * (1 - done / goal)} />
        </svg>
        <div className="min-w-32 flex-1">
          <p className="font-semibold">{t("goalToday")}</p>
          <p className="text-sm text-muted-foreground">{t("goalValue", { done, goal })}</p>
        </div>
        <p className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-sm">
          <Flame className="size-4 text-primary" aria-hidden /> {t("streak", { count: 5 })}
        </p>
      </div>
      <p className="mt-4 rounded-xl bg-keyword/10 px-4 py-3 text-sm">{t("dueReview", { count: 8 })}</p>
      <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {EXERCISES.map(({ key, Icon }) => (
          <li key={key} className="flex items-center gap-2 rounded-xl border border-border px-3 py-2.5 text-sm">
            <Icon className="size-4 text-muted-foreground" aria-hidden /> {t(key)}
          </li>
        ))}
      </ul>
    </div>
  );
}
