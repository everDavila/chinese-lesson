"use client";

import Image from "next/image";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Archive, ArrowRight, BookOpen, CheckCircle2, FlaskConical, Gamepad2, GraduationCap, Layers, Lightbulb, Mail, Play, Presentation, Radio, Volume2 } from "lucide-react";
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
import { LanguageSwitcher } from "@/components/language-switcher";
import { Highlighted } from "@/components/present/card-back";
import { ThemeToggle } from "@/components/theme-toggle";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { DISCARDED, LABS } from "@/lib/labs";
import type { LessonItem, NoteTerm } from "@/lib/lesson-types";
import { speakChinese } from "@/lib/speech";
import { studentLabels } from "@/lib/student-labels";
import { cn } from "@/lib/utils";

// Portada pública con tres públicos (2026-12-10, pedido de Ever tras el pivote al alumno del
// 2026-12-08; nació como piloto en /lab/portada). Tres botones arriba cambian la portada
// entera: «Para estudiantes» (por defecto, porque el alumno es el foco), «Para profesores»
// (?para=profes) y «Laboratorio» (?para=lab); la URL sirve para compartir cada vista.
// Reutiliza las piezas de landing.tsx y suma Juegos y el Laboratorio.

type Audience = "students" | "teachers" | "lab";
type Props = { item: LessonItem | null; noteTerms?: Record<string, NoteTerm> };

export function LandingAudiences({ item, studentItem, teacherItem, noteTerms }: Props & { studentItem: LessonItem | null; teacherItem: LessonItem | null }) {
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
      <LandingHeader />
      {/* Los botones van en su propia fila, fuera de las columnas: así no saltan al cambiar de vista. */}
      <div className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6 lg:pt-8">
        <AudienceButtons audience={audience} choose={choose} />
      </div>
      <main className="flex flex-1 flex-col">
        {audience === "students" && <StudentsLanding item={item} heroItem={studentItem ?? item} noteTerms={noteTerms} choose={choose} />}
        {audience === "teachers" && <TeachersLanding item={item} heroItem={teacherItem ?? item} noteTerms={noteTerms} choose={choose} />}
        {audience === "lab" && <LabLanding choose={choose} />}
      </main>
    </div>
  );
}

// La cabecera de la portada real (la de landing.tsx): sin el enlace a Lab, que ya es uno de los
// tres botones.
function LandingHeader() {
  const t = useTranslations("Landing");
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center gap-1 px-4 py-5 sm:gap-2 sm:px-6">
      <Link href="/" className="mr-auto flex shrink-0 items-baseline gap-2 whitespace-nowrap">
        <span lang="zh-Hans" className="font-hanzi text-2xl font-semibold">认识</span>
        <span className="hidden font-hanzi text-lg text-muted-foreground sm:inline">Renshi</span>
      </Link>
      <nav className="flex items-center gap-1 text-sm sm:gap-2">
        <a href="#como-funciona" className="hidden rounded-md px-2 py-1 hover:bg-muted md:inline">{t("howItWorks")}</a>
        <Link href="/login" className="rounded-lg border border-border px-3 py-1.5 whitespace-nowrap hover:bg-muted">{t("login")}</Link>
        <ThemeToggle />
        <LanguageSwitcher compact />
      </nav>
    </header>
  );
}

// Los tres botones que cambian la portada entera: estudiantes, profesores y Laboratorio. Son
// botones con aria-pressed (no pestañas): cada uno cambia la página, no un panel.
// En móvil van sin icono y con la etiqueta corta («Estudiantes», sin «Para»): caben en una línea.
const AUDIENCES = [
  { key: "students", label: "forStudents", short: "forStudentsShort", Icon: GraduationCap },
  { key: "teachers", label: "forTeachers", short: "forTeachersShort", Icon: Presentation },
  { key: "lab", label: "forLab", short: "forLabShort", Icon: FlaskConical },
] as const;

function AudienceButtons({ audience, choose }: { audience: Audience; choose: (a: Audience) => void }) {
  const t = useTranslations("LabLanding");
  return (
    <div role="group" aria-label={t("audienceLabel")} className="grid w-full max-w-xl grid-cols-3 gap-1 rounded-2xl border border-border bg-card p-1 sm:gap-1.5 sm:p-1.5">
      {AUDIENCES.map(({ key, label, short, Icon }) => (
        <button
          key={key}
          type="button"
          aria-pressed={audience === key}
          onClick={() => choose(key)}
          className={cn(
            "flex min-h-11 items-center justify-center gap-2 rounded-xl px-1.5 py-2 text-sm leading-tight font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-12 sm:px-2 sm:text-base",
            audience === key ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted",
          )}
        >
          <Icon className="hidden size-5 shrink-0 sm:block" aria-hidden />
          <span className="sm:hidden">{t(short)}</span>
          <span className="hidden sm:inline">{t(label)}</span>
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

// Tres accesos a las secciones de abajo (01 Aprende, 02 Practica, 03 Juega): en vez de repetir la
// introducción, cada tarjeta dice qué hay en la sección y lleva a ella.
function SectionLinks({ items }: { items: { n: string; label: string; title: string; href: string }[] }) {
  return (
    <ul className="mx-auto grid w-full max-w-6xl gap-2 px-4 pb-12 sm:grid-cols-3 sm:gap-3 sm:px-6 sm:pb-14">
      {items.map((a) => (
        <li key={a.n}>
          <a
            href={a.href}
            className="group flex h-full items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 transition-colors hover:border-keyword-text hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:py-4"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
                {a.n} · {a.label}
              </span>
              <span className="font-medium">{a.title}</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-keyword-text transition-transform group-hover:translate-x-0.5" aria-hidden />
          </a>
        </li>
      ))}
    </ul>
  );
}

// `aside` sustituye a la palabra trazada de la columna derecha (la vista de estudiantes pone la tarjeta con frases).
function Hero({ item, title, intro, aside, children }: { item: LessonItem | null; title: React.ReactNode; intro: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mx-auto grid w-full max-w-6xl items-start gap-8 px-4 pt-5 pb-10 sm:gap-10 sm:px-6 sm:pt-6 sm:pb-12 lg:grid-cols-[1.2fr_1fr] lg:pt-8">
      <div className="flex flex-col gap-5 sm:gap-6">
        <h1 className="font-hanzi text-[clamp(2rem,4vw,3.25rem)] leading-[1.1] font-semibold">{title}</h1>
        <p className="max-w-xl text-base text-muted-foreground sm:text-lg">{intro}</p>
        {children}
      </div>
      {aside ?? (item && <TracedWord item={item} />)}
    </section>
  );
}

// La palabra en contexto: frases y notas de la Lección de ejemplo (igual que la portada actual).
// `skip`: frases que ya se vieron más arriba (la tarjeta del hero muestra las dos primeras). Se
// muestran las que quedan; solo si no queda ninguna se vuelve a empezar.
function WordInContext({ item, noteTerms, label, skip = 0 }: { item: LessonItem; noteTerms?: Record<string, NoteTerm>; label: { sentences: string; foot: string }; skip?: number }) {
  const t = useTranslations("Landing");
  const lang = useContentLanguage();
  const labels = studentLabels(lang);
  const sense = item.word.senses[item.senseIndex];
  return (
    <div className="mt-10 grid gap-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-border bg-card p-5">
        <p className="mb-2 text-sm font-medium">{label.sentences}</p>
        <ol>
          {(sense.sentences.length > skip ? sense.sentences.slice(skip) : sense.sentences).slice(0, 3).map((s, i) => (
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

// El ejemplo del hero: una palabra con dos de sus frases, para que la primera pantalla cumpla
// el titular («en frases, no en palabras sueltas»). Usa 认识, de la Lección de ejemplo, que sí
// trae frases (las palabras de hero-words.ts no). Pinyin y traducción se muestran u ocultan
// para las dos frases a la vez.
function HeroWordCard({ item }: { item: LessonItem }) {
  const t = useTranslations("LabLanding");
  const lang = useContentLanguage();
  const labels = studentLabels(lang);
  const sense = item.word.senses[item.senseIndex];
  const [pinyin, setPinyin] = useState(false);
  const [translation, setTranslation] = useState(true);
  const chip =
    "rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted aria-pressed:border-keyword-text aria-pressed:text-keyword-text";
  return (
    <div className="flex w-full flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">{t("heroExample")}</p>
        <div className="flex shrink-0 gap-1.5">
          <button type="button" aria-pressed={pinyin} onClick={() => setPinyin((v) => !v)} className={chip}>
            {t("heroPinyin")}
          </button>
          <button type="button" aria-pressed={translation} onClick={() => setTranslation((v) => !v)} className={chip}>
            {t("heroTranslation")}
          </button>
        </div>
      </div>
      <TracedWord item={item} cellClassName="size-[min(32vw,9.5rem)]" />
      <ol className="flex flex-col border-t border-border">
        {sense.sentences.slice(0, 2).map((s, i) => (
          <li key={i} className="flex items-start gap-3 border-b border-border py-3 last:border-b-0 last:pb-0">
            <div className="min-w-0 flex-1">
              <p lang="zh-Hans" className="font-hanzi text-xl">
                <Highlighted text={s.zh} keyword={item.word.hanzi} />
              </p>
              {pinyin && <p lang="zh-Latn" className="text-sm text-muted-foreground">{s.pinyin}</p>}
              {translation && <p className="text-sm text-muted-foreground">{s[lang] || s.es}</p>}
            </div>
            <button type="button" aria-label={labels.listenSentence} onClick={() => speakChinese(s.zh)} className="shrink-0 rounded-md border border-border p-1.5 hover:bg-muted">
              <Volume2 className="size-4" />
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

function StudentsLanding({ item, heroItem, noteTerms, choose }: Props & { heroItem: LessonItem | null; choose: (a: Audience) => void }) {
  const t = useTranslations("LabLanding");
  const hl = (chunks: React.ReactNode) => <span className="text-keyword-text">{chunks}</span>;
  return (
    <>
      <Hero item={heroItem} title={t.rich("studentsTitle", { hl })} intro={t("studentsIntro")} aside={item && <HeroWordCard item={item} />}>
        {/* El botón lleva a /alfa (pedir acceso por correo): dice eso, y el aviso de alfa va pegado a él. */}
        {/* En móvil: botón, aviso y «Cómo funciona», en ese orden; desde sm, botón y enlace en una fila. */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <Link href="/alfa" className={cn(cta, "order-1 w-full sm:w-auto")}>
            <Mail className="size-4" aria-hidden /> {t("studentsCta")}
          </Link>
          <p className="order-2 basis-full text-center text-sm text-muted-foreground sm:order-3 sm:text-left">{t("studentsNote")}</p>
          <a href="#como-funciona" className="order-3 mx-auto inline-flex items-center gap-1 py-1 font-medium text-keyword-text underline-offset-4 hover:underline sm:order-2 sm:mx-0">
            {t("howItWorks")} <ArrowRight className="size-4" />
          </a>
        </div>
      </Hero>

      <SectionLinks
        items={[
          { n: "01", label: t("learn"), title: t("sAdv1Title"), href: "#como-funciona" },
          { n: "02", label: t("practice"), title: t("sAdv2Title"), href: "#practica" },
          { n: "03", label: t("play"), title: t("sAdv3Title"), href: "#juega" },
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
          {item && <WordInContext item={item} noteTerms={noteTerms} skip={2} label={{ sentences: t("learnSentences"), foot: t("learnFoot") }} />}
        </div>
      </section>

      {/* 02 · Practica */}
      <section id="practica" className="mx-auto grid scroll-mt-16 w-full max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1fr]">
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
      <section id="juega" className="scroll-mt-16 border-y border-border bg-card/50">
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
        <Link href="/alfa" className={cn(cta, "mt-6")}>
          <Mail className="size-4" aria-hidden /> {t("studentsCta")}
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

// La portada del Laboratorio: lo que está en prueba, lo que ya pasó a Renshi y lo descartado,
// del registro real (src/lib/labs.ts). Sin la palabra animada: aquí el protagonista es lo nuevo.
function LabLanding({ choose }: { choose: (a: Audience) => void }) {
  const t = useTranslations("LabLanding");
  const tl = useTranslations("Lab");
  const testing = LABS.filter((l) => l.status === "testing" && l.slug !== "portada");
  const implemented = LABS.filter((l) => l.status === "implemented");
  const locale = useLocale();
  const fmtDate = (d: string) => new Intl.DateTimeFormat(locale, { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  return (
    <>
      <section className="mx-auto grid w-full max-w-6xl items-start gap-10 px-4 pt-6 pb-12 sm:px-6 lg:grid-cols-[1.2fr_1fr] lg:pt-8">
        <div className="flex flex-col gap-6">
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
        </div>
        {testing[0] && <LabSpotlight slug={testing[0].slug} counts={[testing.length, implemented.length, DISCARDED.length]} />}
      </section>

      <LabGroup n={testing.length} title={t("labTesting")} sub={t("labTestingSub")} shaded>
        {testing.map((l) => (
          <LabCard key={l.slug} href={`/lab/${l.slug}`} kind="testing" tag={tl("testingTag")} title={tl(`items.${l.slug}.title`)} text={tl(`items.${l.slug}.summary`)} />
        ))}
      </LabGroup>

      <LabGroup n={implemented.length} title={t("labGraduated")} sub={t("labGraduatedSub")}>
        {implemented.map((l) => (
          <LabCard key={l.slug} href={`/lab/${l.slug}`} kind="implemented" tag={tl("implementedTag")} title={tl(`items.${l.slug}.title`)} text={tl(`items.${l.slug}.summary`)} />
        ))}
      </LabGroup>

      {/* Descartadas: a la vista, por si alguien le da la vuelta a una idea. */}
      <LabGroup n={DISCARDED.length} title={t("labDiscarded")} sub={t("labDiscardedSub")} shaded>
        {DISCARDED.map((d) => (
          <LabCard
            key={d.slug}
            href={`/lab#descartada-${d.slug}`}
            kind="discarded"
            tag={t("discardedTag", { date: fmtDate(d.date) })}
            title={tl(`discarded.${d.slug}.title`)}
            text={tl(`discarded.${d.slug}.why`)}
            cta={t("discardedCta")}
          />
        ))}
      </LabGroup>

      <Motto>
        <button type="button" onClick={() => choose("students")} className={cn(cta, "mt-6")}>
          <GraduationCap className="size-4" aria-hidden /> {t("switchToStudentsShort")}
        </button>
      </Motto>
    </>
  );
}

// Portadas de los experimentos que ya tienen una ilustración propia.
const LAB_COVERS: Record<string, string> = { "la-radio": "/juegos/la-radio/portada.webp" };

// Lo más nuevo del Laboratorio (el experimento en prueba con el cambio más reciente) y las tres
// cifras del laboratorio: llena el hero con movimiento real, no con decoración.
function LabSpotlight({ slug, counts }: { slug: string; counts: [number, number, number] }) {
  const t = useTranslations("LabLanding");
  const tl = useTranslations("Lab");
  const cover = LAB_COVERS[slug];
  const stats = [
    { n: counts[0], label: t("statTesting"), Icon: FlaskConical },
    { n: counts[1], label: t("statGraduated"), Icon: CheckCircle2 },
    { n: counts[2], label: t("statDiscarded"), Icon: Archive },
  ];
  return (
    <div className="flex flex-col gap-3">
      <Link href={`/lab/${slug}` as "/lab"} className="overflow-hidden rounded-2xl border border-border bg-card shadow-lg transition-colors hover:bg-muted">
        <div className="relative aspect-[16/9] w-full bg-muted">
          {cover ? (
            <Image src={cover} alt="" fill sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" />
          ) : (
            <FlaskConical className="absolute inset-0 m-auto size-12 text-muted-foreground/50" aria-hidden />
          )}
          <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-rating-2 px-2.5 py-0.5 text-xs font-medium text-black">
            <FlaskConical className="size-3.5" aria-hidden /> {t("spotlightTag")}
          </span>
        </div>
        <div className="flex flex-col gap-1 p-4">
          <span className="font-medium">{tl(`items.${slug}.title`)}</span>
          <span className="line-clamp-2 text-sm text-muted-foreground">{tl(`items.${slug}.summary`)}</span>
          <span className="mt-1 text-sm font-medium text-keyword-text">{t("spotlightCta")} →</span>
        </div>
      </Link>
      <ul className="grid grid-cols-3 gap-2">
        {stats.map(({ n, label, Icon }) => (
          <li key={label} className="flex flex-col items-center gap-0.5 rounded-xl border border-border bg-card px-2 py-3 text-center">
            <span className="font-hanzi text-2xl font-semibold tabular-nums">{n}</span>
            <span className="flex items-center gap-1 text-xs text-muted-foreground"><Icon className="size-3.5 shrink-0" aria-hidden /> {label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Un grupo del Laboratorio (en prueba, implementadas, descartadas): mismo formato para los tres.
function LabGroup({ n, title, sub, shaded, children }: { n: number; title: string; sub: string; shaded?: boolean; children: React.ReactNode }) {
  return (
    <section className={cn(shaded && "border-y border-border bg-card/50")}>
      <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
        <Eyebrow n={String(n).padStart(2, "0")}>{title}</Eyebrow>
        <p className="mt-3 max-w-2xl text-muted-foreground">{sub}</p>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</ul>
      </div>
    </section>
  );
}

// Tarjeta de un experimento. La etiqueta dice el estado con icono y texto, no solo con color;
// la descartada lleva borde discontinuo y una invitación a proponer cómo rescatarla.
function LabCard({ href, kind, tag, title, text, cta: action }: { href: string; kind: "testing" | "implemented" | "discarded"; tag: string; title: string; text: string; cta?: string }) {
  const Icon = kind === "testing" ? FlaskConical : kind === "implemented" ? CheckCircle2 : Archive;
  return (
    <li>
      <Link
        href={href as "/lab"}
        className={cn(
          "flex h-full flex-col gap-2 rounded-2xl border bg-card p-4 transition-colors hover:bg-muted",
          kind === "discarded" ? "border-dashed border-border" : "border-border",
        )}
      >
        <span
          className={cn(
            "inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium",
            kind === "testing" && "bg-rating-2 text-black",
            kind === "implemented" && "bg-rating-3 text-black",
            kind === "discarded" && "border border-border text-muted-foreground",
          )}
        >
          <Icon className="size-3.5" aria-hidden /> {tag}
        </span>
        <span className="font-medium">{title}</span>
        <span className="line-clamp-3 text-sm text-muted-foreground">{text}</span>
        {action && <span className="mt-auto pt-1 text-sm font-medium text-keyword-text">{action}</span>}
      </Link>
    </li>
  );
}

/* ───────────── Para profesores ───────────── */

function TeachersLanding({ item, heroItem, noteTerms, choose }: Props & { heroItem: LessonItem | null; choose: (a: Audience) => void }) {
  const t = useTranslations("LabLanding");
  const tl = useTranslations("Landing");
  const hl = (chunks: React.ReactNode) => <span className="text-keyword-text">{chunks}</span>;
  return (
    <>
      <Hero item={heroItem} title={tl.rich("title", { hl })} intro={tl("intro")}>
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
