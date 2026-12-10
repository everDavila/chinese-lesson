"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowRight, BookOpen, FlaskConical, Gamepad2, GraduationCap, Layers, Lightbulb, Play, Presentation, Radio } from "lucide-react";
import { Seal } from "@/components/juegos/seal";
import {
  CatalogPreview,
  ClampedText,
  Eyebrow,
  PhonePreview,
  SentencePreview,
  StudyPreview,
  TracedWord,
  cta,
  h2,
  pick,
  useContentLanguage,
} from "@/components/landing/landing";
import { Highlighted } from "@/components/present/card-back";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { LABS } from "@/lib/labs";
import type { LessonItem, NoteTerm } from "@/lib/lesson-types";
import { studentLabels } from "@/lib/student-labels";
import { cn } from "@/lib/utils";

// Maqueta de la portada con dos públicos (2026-12-10, pedido de Ever tras el pivote al
// alumno del 2026-12-08). Tres botones arriba cambian la portada entera: «Para estudiantes»
// (por defecto, porque el alumno es el foco) y «Para profesores» (?para=profes, para poder
// compartir el enlace). Reutiliza las piezas de la portada actual (landing.tsx) y suma
// Juegos; el Laboratorio es el tercer botón (?para=lab). Es un piloto en /lab: la portada real no cambia hasta el GO.

type Audience = "students" | "teachers" | "lab";
type Props = { item: LessonItem | null; noteTerms?: Record<string, NoteTerm> };

export function LandingAudiences({ item, noteTerms }: Props) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const para = params.get("para");
  const audience: Audience = para === "profes" ? "teachers" : para === "lab" ? "lab" : "students";
  const choose = (next: Audience) => {
    if (next === audience) return;
    router.replace(next === "teachers" ? `${pathname}?para=profes` : next === "lab" ? `${pathname}?para=lab` : pathname, { scroll: false });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  return (
    <div className="flex flex-1 flex-col bg-background">
      <main className="flex flex-1 flex-col">
        {audience === "students" && <StudentsLanding item={item} noteTerms={noteTerms} choose={choose} />}
        {audience === "teachers" && <TeachersLanding item={item} noteTerms={noteTerms} choose={choose} />}
        {audience === "lab" && <LabLanding choose={choose} />}
      </main>
    </div>
  );
}

// Los tres botones que cambian la portada entera: estudiantes, profesores y Laboratorio. Son
// botones con aria-pressed (no pestañas): cada uno cambia la página, no un panel.
const AUDIENCES = [
  { key: "students", label: "forStudents", Icon: GraduationCap },
  { key: "teachers", label: "forTeachers", Icon: Presentation },
  { key: "lab", label: "forLab", Icon: FlaskConical },
] as const;

function AudienceButtons({ audience, choose }: { audience: Audience; choose: (a: Audience) => void }) {
  const t = useTranslations("LabLanding");
  return (
    <div role="group" aria-label={t("audienceLabel")} className="grid w-full max-w-xl grid-cols-3 gap-1.5 rounded-2xl border border-border bg-card p-1.5">
      {AUDIENCES.map(({ key, label, Icon }) => (
        <button
          key={key}
          type="button"
          aria-pressed={audience === key}
          onClick={() => choose(key)}
          className={cn(
            "flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-sm leading-tight font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:flex-row sm:gap-2 sm:text-base",
            audience === key ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted",
          )}
        >
          <Icon className="size-5 shrink-0" aria-hidden /> {t(label)}
        </button>
      ))}
    </div>
  );
}

// Tres ventajas en una línea, justo bajo el titular: lo que gana cada público.
function Advantages({ items }: { items: { title: string; text: string }[] }) {
  return (
    <ul className="mx-auto grid w-full max-w-6xl gap-3 px-4 pb-14 sm:grid-cols-3 sm:px-6">
      {items.map((a) => (
        <li key={a.title} className="rounded-2xl border border-border bg-card p-4">
          <p className="font-medium">{a.title}</p>
          <p className="mt-1 text-sm text-muted-foreground">{a.text}</p>
        </li>
      ))}
    </ul>
  );
}

function Hero({ audience, choose, item, title, intro, children }: { audience: Audience; choose: (a: Audience) => void; item: LessonItem | null; title: React.ReactNode; intro: string; children: React.ReactNode }) {
  return (
    <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 pt-6 pb-12 sm:px-6 lg:grid-cols-[1.2fr_1fr] lg:pt-10">
      <div className="flex flex-col gap-6">
        <AudienceButtons audience={audience} choose={choose} />
        <h1 className="font-hanzi text-[clamp(2.25rem,4vw,3.25rem)] leading-[1.1] font-semibold">{title}</h1>
        <p className="max-w-xl text-lg text-muted-foreground">{intro}</p>
        {children}
      </div>
      {item && <TracedWord item={item} />}
    </section>
  );
}

// La palabra en contexto: frases y notas de la Lección de ejemplo (igual que la portada actual).
function WordInContext({ item, noteTerms, label }: { item: LessonItem; noteTerms?: Record<string, NoteTerm>; label: { sentences: string; foot: string } }) {
  const t = useTranslations("Landing");
  const lang = useContentLanguage();
  const labels = studentLabels(lang);
  const sense = item.word.senses[item.senseIndex];
  return (
    <div className="mt-10 grid gap-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-border bg-card p-5">
        <p className="mb-2 text-sm font-medium">{label.sentences}</p>
        <ol>
          {sense.sentences.slice(0, 3).map((s, i) => (
            <SentencePreview key={i} index={i} sentence={s} keyword={item.word.hanzi} />
          ))}
        </ol>
        <p className="mt-2 text-xs text-muted-foreground">{label.foot}</p>
      </div>
      <div className="rounded-2xl border border-border bg-card p-5">
        <p className="mb-3 flex items-center gap-2 text-sm font-medium"><BookOpen className="size-4" /> {t("notes")}</p>
        {sense.nuance && (
          <p className="text-muted-foreground">
            <Highlighted text={pick(sense.nuance, lang)} keyword={item.word.hanzi} small noteTerms={noteTerms} lang={lang} labels={labels} />
          </p>
        )}
        {item.word.culturalNote && (
          <div className="mt-4 rounded-xl bg-keyword/10 p-4">
            <p className="mb-1 flex items-center gap-2 text-sm font-medium text-keyword-text"><Lightbulb className="size-4" /> {t("culturalNote")}</p>
            <ClampedText>
              <Highlighted text={pick(item.word.culturalNote, lang)} keyword={item.word.hanzi} small noteTerms={noteTerms} lang={lang} labels={labels} />
            </ClampedText>
          </div>
        )}
        <p className="mt-3 text-xs text-muted-foreground">{t("tapHint")}</p>
      </div>
    </div>
  );
}

function Motto({ children }: { children: React.ReactNode }) {
  const t = useTranslations("Landing");
  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col items-center gap-3 px-4 py-16 text-center sm:px-6">
      <p lang="zh-Hans" className="font-hanzi text-[clamp(1.5rem,3vw,2.25rem)]">认识一个词，不如认识一句话。</p>
      <p lang="zh-Latn" className="text-muted-foreground">Rènshi yí ge cí, bùrú rènshi yí jù huà.</p>
      {t("mottoTranslation") && <p className="text-muted-foreground">{t("mottoTranslation")}</p>}
      {children}
    </section>
  );
}

/* ───────────── Para estudiantes ───────────── */

function StudentsLanding({ item, noteTerms, choose }: Props & { choose: (a: Audience) => void }) {
  const t = useTranslations("LabLanding");
  const hl = (chunks: React.ReactNode) => <span className="text-keyword-text">{chunks}</span>;
  return (
    <>
      <Hero audience="students" choose={choose} item={item} title={t.rich("studentsTitle", { hl })} intro={t("studentsIntro")}>
        <div className="flex flex-wrap items-center gap-5">
          <Link href="/login" className={cta}>
            {t("studentsCta")} <ArrowRight className="size-4" />
          </Link>
          <a href="#como-funciona" className="inline-flex items-center gap-1 font-medium text-keyword-text underline-offset-4 hover:underline">
            {t("howItWorks")} <ArrowRight className="size-4" />
          </a>
        </div>
        <p className="text-sm text-muted-foreground">{t("studentsNote")}</p>
      </Hero>

      <Advantages
        items={[
          { title: t("sAdv1Title"), text: t("sAdv1") },
          { title: t("sAdv2Title"), text: t("sAdv2") },
          { title: t("sAdv3Title"), text: t("sAdv3") },
        ]}
      />

      {/* 01 · Aprende: la palabra en contexto, que es la diferencia de Renshi. */}
      <section id="como-funciona" className="scroll-mt-16 border-y border-border bg-card/50">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex flex-col gap-4">
            <Eyebrow n="01">{t("learn")}</Eyebrow>
            <h2 className={h2}>{t("learnTitle")}</h2>
            <p className="max-w-2xl text-muted-foreground">{t("learnSub")}</p>
          </div>
          {item && <WordInContext item={item} noteTerms={noteTerms} label={{ sentences: t("learnSentences"), foot: t("learnFoot") }} />}
        </div>
      </section>

      {/* 02 · Practica */}
      <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1fr]">
        <div className="flex flex-col gap-4">
          <Eyebrow n="02">{t("practice")}</Eyebrow>
          <h2 className={h2}>
            {t("practiceTitle1")}
            <br />
            {t("practiceTitle2")}
          </h2>
          <p className="max-w-md text-muted-foreground">{t("practiceSub")}</p>
        </div>
        <StudyPreview />
      </section>

      {/* 03 · Juega */}
      <section className="border-y border-border bg-card/50">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex flex-col gap-4">
            <Eyebrow n="03">{t("play")}</Eyebrow>
            <h2 className={h2}>{t("playTitle")}</h2>
            <p className="max-w-2xl text-muted-foreground">{t("playSub")}</p>
          </div>
          <GamesPreview />
        </div>
      </section>

      <Motto>
        <Link href="/login" className={cn(cta, "mt-6")}>
          {t("studentsCta")} <ArrowRight className="size-4" />
        </Link>
        <button type="button" onClick={() => choose("teachers")} className="text-sm text-keyword-text underline-offset-4 hover:underline">
          {t("switchToTeachers")}
        </button>
      </Motto>
    </>
  );
}

// Los juegos tal como están en /juegos y tres insignias (ganada, a medias, por ganar).
function GamesPreview() {
  const t = useTranslations("LabLanding");
  const tg = useTranslations("Games");
  return (
    <div className="mt-10 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="relative aspect-[16/9] w-full bg-muted">
          <Image src="/juegos/la-radio/portada.webp" alt="" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
        </div>
        <div className="flex flex-col gap-1 p-4">
          <span className="font-medium">{tg("radio.title")}</span>
          <span className="text-sm text-muted-foreground">{tg("radio.hint")}</span>
        </div>
      </div>
      <div className="flex flex-col gap-4">
        {(["cazador", "ensambla"] as const).map((k) => (
          <div key={k} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4">
            {k === "cazador" ? <Radio className="size-6 shrink-0 text-muted-foreground" aria-hidden /> : <Gamepad2 className="size-6 shrink-0 text-muted-foreground" aria-hidden />}
            <div className="min-w-0">
              <p className="font-medium">{tg(`${k}.title`)}</p>
              <p className="text-sm text-muted-foreground">{k === "cazador" ? t("cazadorShort") : t("ensamblaShort")}</p>
            </div>
          </div>
        ))}
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="font-medium">{tg("collectionTitle")}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t("badgesSub")}</p>
          <div className="mt-3 flex gap-3">
            <Seal progress={1} earned>家</Seal>
            <Seal progress={0.55} earned={false}>吃</Seal>
            <Seal progress={0} earned={false}>旅</Seal>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────────── Laboratorio ───────────── */

// La portada del Laboratorio: lo que está en prueba ahora y lo que ya pasó a Renshi, del
// registro real (src/lib/labs.ts). Sin la palabra animada: aquí el protagonista es lo nuevo.
function LabLanding({ choose }: { choose: (a: Audience) => void }) {
  const t = useTranslations("LabLanding");
  const tl = useTranslations("Lab");
  const testing = LABS.filter((l) => l.status === "testing" && l.slug !== "portada");
  const implemented = LABS.filter((l) => l.status === "implemented");
  return (
    <>
      <section className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pt-6 pb-12 sm:px-6 lg:pt-10">
        <AudienceButtons audience="lab" choose={choose} />
        <h1 className="font-hanzi text-[clamp(2.25rem,4vw,3.25rem)] leading-[1.1] font-semibold">{t.rich("labTitle", { hl: (c) => <span className="text-keyword-text">{c}</span> })}</h1>
        <p className="max-w-2xl text-lg text-muted-foreground">{t("labSub")}</p>
        <div className="flex flex-wrap items-center gap-5">
          <Link href="/lab" className={cta}>
            <FlaskConical className="size-4" aria-hidden /> {t("labCta")}
          </Link>
          <Link href="/lab#ideas" className="inline-flex items-center gap-1 font-medium text-keyword-text underline-offset-4 hover:underline">
            {t("labIdea")} <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>

      <section className="border-y border-border bg-card/50">
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
          <Eyebrow n={String(testing.length).padStart(2, "0")}>{t("labTesting")}</Eyebrow>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {testing.map((l) => (
              <li key={l.slug}>
                <Link href={`/lab/${l.slug}` as "/lab"} className="flex h-full flex-col gap-2 rounded-2xl border border-border bg-card p-4 transition-colors hover:bg-muted">
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-rating-2 px-2.5 py-0.5 text-xs font-medium text-black">
                    <FlaskConical className="size-3.5" aria-hidden /> {tl("testingTag")}
                  </span>
                  <span className="font-medium">{tl(`items.${l.slug}.title`)}</span>
                  <span className="line-clamp-3 text-sm text-muted-foreground">{tl(`items.${l.slug}.summary`)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
        <Eyebrow n={String(implemented.length).padStart(2, "0")}>{t("labGraduated")}</Eyebrow>
        <p className="mt-3 max-w-2xl text-muted-foreground">{t("labGraduatedSub")}</p>
        <ul className="mt-6 flex flex-wrap gap-2">
          {implemented.map((l) => (
            <li key={l.slug} className="inline-flex items-center gap-1.5 rounded-full border border-rating-3 px-3 py-1 text-sm">
              <span className="size-2 rounded-full bg-rating-3" aria-hidden /> {tl(`items.${l.slug}.title`)}
            </li>
          ))}
        </ul>
      </section>

      <Motto>
        <button type="button" onClick={() => choose("students")} className={cn(cta, "mt-6")}>
          <GraduationCap className="size-4" aria-hidden /> {t("switchToStudentsShort")}
        </button>
      </Motto>
    </>
  );
}

/* ───────────── Para profesores ───────────── */

function TeachersLanding({ item, noteTerms, choose }: Props & { choose: (a: Audience) => void }) {
  const t = useTranslations("LabLanding");
  const tl = useTranslations("Landing");
  const hl = (chunks: React.ReactNode) => <span className="text-keyword-text">{chunks}</span>;
  return (
    <>
      <Hero audience="teachers" choose={choose} item={item} title={tl.rich("title", { hl })} intro={tl("intro")}>
        <div className="flex flex-wrap items-center gap-5">
          <Link href="/present" className={cta}>
            <Play className="size-4 fill-current" /> {tl("ctaDemo")}
          </Link>
          <a href="#como-funciona" className="inline-flex items-center gap-1 font-medium text-keyword-text underline-offset-4 hover:underline">
            {t("howItWorks")} <ArrowRight className="size-4" />
          </a>
        </div>
        <p className="text-sm text-muted-foreground">{tl("noSignup")}</p>
      </Hero>

      <Advantages
        items={[
          { title: t("tAdv1Title"), text: t("tAdv1") },
          { title: t("tAdv2Title"), text: t("tAdv2") },
          { title: t("tAdv3Title"), text: t("tAdv3") },
        ]}
      />

      {/* 01 · Prepara */}
      <section id="como-funciona" className="scroll-mt-16 border-y border-border bg-card/50">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1fr]">
          <div className="flex flex-col gap-4">
            <Eyebrow n="01">{tl("prepare")}</Eyebrow>
            <h2 className={h2}>
              {tl("prepareTitle1")}
              <br />
              {tl("prepareTitle2")}
            </h2>
            <p className="max-w-md text-muted-foreground">{tl("prepareSub")}</p>
          </div>
          <CatalogPreview />
        </div>
      </section>

      {/* 02 · Enseña */}
      <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-col gap-4">
          <Eyebrow n="02">{tl("teach")}</Eyebrow>
          <h2 className={h2}>{tl("teachTitle")}</h2>
          <p className="max-w-2xl text-muted-foreground">{tl("teachSub")}</p>
        </div>
        {item && <WordInContext item={item} noteTerms={noteTerms} label={{ sentences: tl("sentences"), foot: tl("rotation") }} />}
      </section>

      {/* 03 · En clase */}
      <section className="border-y border-border bg-card/50">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="flex flex-col gap-4">
            <Eyebrow n="03">{tl("participate")}</Eyebrow>
            <h2 className={h2}>
              {tl("participateTitle1")}
              <br />
              {tl("participateTitle2")}
            </h2>
            <p className="max-w-md text-muted-foreground">{tl("participateSub")}</p>
          </div>
          {item && <PhonePreview item={item} />}
        </div>
      </section>

      {/* 04 · Y en casa: el alumno sigue solo, con enlace a su portada. */}
      <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.9fr_1.1fr]">
        <StudyPreview />
        <div className="flex flex-col gap-4">
          <Eyebrow n="04">{t("atHome")}</Eyebrow>
          <h2 className={h2}>{t("atHomeTitle")}</h2>
          <p className="max-w-md text-muted-foreground">{t("atHomeSub")}</p>
          <button type="button" onClick={() => choose("students")} className="inline-flex w-fit items-center gap-1 font-medium text-keyword-text underline-offset-4 hover:underline">
            <Layers className="size-4" aria-hidden /> {t("switchToStudents")} <ArrowRight className="size-4" />
          </button>
        </div>
      </section>

      <Motto>
        <Link href="/present" className={cn(cta, "mt-6")}>
          <Play className="size-4 fill-current" /> {tl("ctaDemo")}
        </Link>
        <Link href="/lab#ideas" className="text-sm text-keyword-text underline-offset-4 hover:underline">{tl("idea")}</Link>
      </Motto>
    </>
  );
}
