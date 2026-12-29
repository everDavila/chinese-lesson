import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { AnswerExercise } from "@/lib/answer-memory";
import { getStruggles, type StruggleView } from "@/lib/student-struggles";
import { cn } from "@/lib/utils";

// «Lo que te cuesta» en Diagnóstico: lo que se repite en la memoria de respuestas, siempre con su
// evidencia. Sin nada que se repita lo dice y muestra lo último que falló; no inventa un perfil.

const EXERCISE_NAME = {
  emparejar: "exercisePair", tonos: "exerciseTones", escuchar: "exerciseListen", completar: "exerciseFill", elegir: "exerciseChoose",
  pinyin: "exercisePinyin", sonidos: "exerciseSounds", ordenar: "exerciseOrder", gramatica: "exerciseGrammar", frases: "exerciseSentences", teclear: "exerciseType", corregir: "exerciseCorrect", conversa: "exerciseConversa", responde: "exerciseReply",
} as const satisfies Record<AnswerExercise, string>;

export async function Struggles() {
  const [t, view] = await Promise.all([getTranslations("StudentWorkspace"), getStruggles()]);
  if (!view) return null;
  const zh = (s: string) => <span lang="zh-Hans" className="font-hanzi">{s}</span>;

  const title = (s: StruggleView) => {
    if (s.type === "grammar") return s.pointTitle;
    if (s.type === "tones" && s.tones) return t("strugTones", { a: s.tones[0], b: s.tones[1] });
    if (s.type === "pair") return t.rich("strugPair", { a: () => zh(s.words[0].hanzi), b: () => zh(s.words[1].hanzi) });
    return zh(s.words[0].hanzi);
  };
  const reason = (s: StruggleView) =>
    s.type === "grammar" ? t("strugGrammarWhy")
    : s.type === "tones" ? t("strugTonesWhy")
    : s.type === "pair" ? t(s.toneOnly ? "strugPairToneWhy" : "strugPairWhy")
    : t("strugWordWhy", { exercise: t(EXERCISE_NAME[s.exercise]) });

  return (
    <section aria-labelledby="diag-struggles" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="diag-struggles" className="font-display text-2xl font-semibold">{t("strugTitle")}</h2>
        {(view.struggles.length > 0 || view.recent.length > 0) && (
          <Link href="/estudiante?repaso=errores" className={cn(buttonVariants(), "h-11")}>{t("mistakesAll")}</Link>
        )}
      </div>
      {view.struggles.length > 0 ? (
        <>
          <ul className="space-y-3">
            {view.struggles.map((s) => (
              <li key={s.key} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-2xl border border-border bg-card p-4">
                <div className="min-w-48 flex-1">
                  <h3 className="text-xl font-medium">{title(s)}</h3>
                  {s.type === "pair" && <p className="text-sm text-muted-foreground">{s.words.map((w) => `${w.pinyin} · ${w.meaningEs}`).join(" / ")}</p>}
                  <p className="mt-1">{reason(s)}</p>
                  <p className="mt-1 text-sm text-muted-foreground tabular-nums">{t("hardMeta", { wrong: s.misses, attempts: s.attempts })}</p>
                </div>
                <Link href={s.href} className={cn(buttonVariants({ variant: "outline" }), "h-11")}>{t(s.type === "grammar" ? "strugPracticeGrammar" : "strugPractice")}</Link>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">{t("strugExit")}</p>
        </>
      ) : (
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="font-medium">{t("strugLearningTitle")}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t("strugLearningText")}</p>
          {view.recent.length > 0 && (
            <>
              <h3 className="mt-4 text-sm font-medium">{t("strugRecent")}</h3>
              <ul className="mt-1 divide-y divide-border">
                {view.recent.map((r) => (
                  <li key={r.key} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5">
                    <span>
                      {r.word ? <><span lang="zh-Hans" className="font-hanzi text-xl">{r.word.hanzi}</span> <span className="text-sm text-muted-foreground">{r.word.pinyin}</span></> : r.pointTitle}
                    </span>
                    <span className="text-sm text-muted-foreground">{t(EXERCISE_NAME[r.exercise])}{r.chosen && ` · ${t("strugAnswered", { answer: r.chosen })}`}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </section>
  );
}
