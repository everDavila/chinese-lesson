import { randomInt } from "node:crypto";
import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PracticePicker } from "@/components/student/practice-picker";
import { GrammarGame } from "@/components/student/grammar-game";
import { PracticeEmpty } from "@/components/student/practice/practice-shell";
import { ReplyGame } from "@/components/student/reply-game";
import { SentenceListeningGame } from "@/components/student/sentence-listening-game";
import { TypeWordGame } from "@/components/student/type-word-game";
import { OrderGame } from "@/components/student/order-game";
import { PinyinGame } from "@/components/student/pinyin-game";
import { SoundsGame } from "@/components/student/sounds-game";
import { ChooseGame } from "@/components/student/choose-game";
import { ClozeGame } from "@/components/student/cloze-game";
import { ListeningGame } from "@/components/student/listening-game";
import { PracticeMemory } from "@/components/student/practice-memory";
import { PairingGame } from "@/components/student/pairing-game";
import { TonePractice } from "@/components/student/tone-practice";
import { WriteGame } from "@/components/student/write-game";
import { FreshAfterExit } from "@/components/student/exit-button";
import { StudentShell } from "@/components/student/student-shell";
import { StudyCard } from "@/components/student/study-card";
import { StudySheet } from "@/components/student/study-sheet";
import { Link } from "@/i18n/navigation";
import { hskLevelCounts } from "@/lib/content";
import { requireProfile } from "@/lib/guard";
import { buildSession as buildGrammarSession } from "@/lib/grammar-practice";
import { pickDialogues, replyLevels, reviewedDialogues, shuffleReplies } from "@/lib/reply-practice";
import { REPLY_SIZE } from "@/lib/dialogue";
import { getPastReplies } from "@/lib/student-reply";
import { orderItemsOf } from "@/lib/order";
import { ORDER_ADJUSTS, ORDER_NOTES } from "@/lib/order-adjusts";
import { getDeck } from "@/lib/student-decks";
import { getPracticeLesson } from "@/lib/lessons";
import { fitSentences } from "@/lib/sentence-fit";
import { buildQuestionsFor as buildSentenceQuestions } from "@/lib/listen-sentence";
import { seededRng } from "@/lib/pairing";
import { entriesOfLesson } from "@/lib/practice-sentences";
import { getEntries, getSpareCards, getSyllables, getToneTwins, withCharNotes } from "@/lib/practice-sentences-data";
import { buildQuestionsFor as buildTypeQuestions } from "@/lib/type-word";
import { DEFAULT_AMOUNT, PRACTICE_AMOUNTS, parseAmount, parseExercise, parseExerciseId, parseWordIds, skillOf, type SourceProgress, type ThemeGroup } from "@/lib/practice-pick";
import { getBookmarkIds, getLevelProgress, getSentenceBookmarkIds } from "@/lib/student-progress";
import { getClozeMaterial, getSeenWords, getSoundAlikes, getWrittenIds, getBlockProgress, listFrequencyBlocks, listRadicalBlocks, getLexicon, listThemesWithProgress, planPractice } from "@/lib/student-practice";
import { getDueWords, getStudentStats } from "@/lib/student-stats";
import { PracticeSkeleton } from "@/components/student/practice-skeleton";
import { MistakesPractice } from "@/components/student/mistakes-practice";
import { countMistakes, getMistakesPlan } from "@/lib/student-mistakes";

// Práctica del alumno. Sin parámetros: elige ejercicio, cantidad y fuente
// (nivel HSK o tema del sistema). Con ?fuente=hsk-1&n=20&ejercicio=tarjeta
// abre esa práctica: «estudiar» (la ficha de palabras nuevas, sin valorar),
// «tarjeta» (repasar: ve cómo se dibuja, recuerda y se valora), «escribir» (trazos) o «emparejar» (unir palabra y significado) «tonos» (oír y elegir el tono de cada sílaba) o «escuchar» (oír y elegir el hanzi) o «completar» (elegir la palabra que falta en una frase). ?repaso=1 (vencidas), ?repaso=dificiles o
// ?repaso=favoritas practican esas palabras, vengan del nivel o tema que
// vengan; ?repaso=estas&palabras=<ids> repasa justo esas (las de la práctica que se acaba de
// terminar), ?repaso=errores arma «Mis errores» (lo que falla, cada error con su ejercicio) y ?fuente=…&vistas=si, lo ya visto y sin dominar de una fuente. Pide sesión: sin ella, al login.
export const metadata: Metadata = {
  title: "Aprender · Renshi",
  robots: { index: false },
};

export default function Page({ params, searchParams }: PageProps<"/[locale]/estudiante">) {
  return (
    <Suspense fallback={<PracticeSkeleton />}>
      <KeyedPractice params={params} searchParams={searchParams} />
    </Suspense>
  );
}

// La clave nace de la URL: al cambiar de pantalla (p. ej. «Salir» de un ejercicio) React vuelve a mostrar el
// esqueleto al instante en vez de dejar la pantalla anterior congelada hasta que el servidor responda.
async function KeyedPractice({ params, searchParams }: PageProps<"/[locale]/estudiante">) {
  const key = new URLSearchParams(Object.entries(await searchParams).flatMap(([k, v]) => (v === undefined ? [] : [[k, Array.isArray(v) ? v.join(",") : v]]))).toString();
  return (
    <Suspense key={key} fallback={<PracticeSkeleton />}>
      <Practice params={params} searchParams={searchParams} />
    </Suspense>
  );
}

// La franja de «lo que toca repasar»: lee el historial del alumno (lo más pesado de la página), así que llega por su cuenta y no retrasa el selector.
async function MemoryStrip() {
  const [stats, dueCards, dueWrite, mistakes] = await Promise.all([getStudentStats(), getDueWords("recognize"), getDueWords("write"), countMistakes().catch(() => 0)]);
  return <PracticeMemory stats={stats} dueCards={dueCards} dueWrite={dueWrite} mistakes={mistakes} />;
}

const GROUP_ORDER: ThemeGroup[] = ["situations", "topics", "wordTypes", "functions", "other"];
const DIFFICULTY_KEY = { basic: "difficultyBasic", intermediate: "difficultyIntermediate", advanced: "difficultyAdvanced" } as const;
const GROUP_KEY = { situations: "groupSituations", topics: "groupTopics", wordTypes: "groupWordTypes", functions: "groupFunctions", other: "groupOther" } as const;

async function Practice({
  params,
  searchParams,
}: {
  params: PageProps<"/[locale]/estudiante">["params"];
  searchParams: PageProps<"/[locale]/estudiante">["searchParams"];
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await requireProfile();
  const t = await getTranslations("StudentWorkspace");
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  // «Estudiar» enseña palabras nuevas de una fuente; los repasos por lista (vencidas, difíciles, favoritas) se hacen con la tarjeta.
  const requested = parseExercise(one(sp.ejercicio));
  const exercise = one(sp.repaso) && requested === "study" ? "card" : requested;
  const skill = skillOf(exercise);
  const shell = (children: React.ReactNode) => <StudentShell name={profile.displayName}>{children}</StudentShell>;
  const empty = (title: string, text: string) => shell(<PracticeEmpty xiaomo title={title} reason={text} backLabel={t("pickBack")} />);

  // «Gramática» no parte de palabras ni de una fuente: consignas del temario HSK 1, mezcladas.
  if (exercise === "grammar" && !one(sp.repaso)) {
    const grammarItems = buildGrammarSession(parseAmount(one(sp.n)), Math.random);
    return shell(<GrammarGame key={grammarItems.map((i) => i.prompt.es).join("|")} items={grammarItems} signedIn />);
  }

  // «Responde» tampoco parte de palabras: conversaciones de un nivel (?nivel=), primero las que no hizo o falló.
  if (exercise === "reply" && !one(sp.repaso)) {
    const levels = replyLevels();
    const chosen = levels.find((l) => String(l.level) === one(sp.nivel)) ?? levels[0];
    if (!chosen) return empty(t("replyEmptyTitle"), t("replyEmptyText"));
    const rng = seededRng(randomInt(2 ** 30));
    const pool = reviewedDialogues().filter((d) => d.level === chosen.level);
    const dialogues = pickDialogues(pool, await getPastReplies()).map((d) => shuffleReplies(d, rng));
    const next = chosen.count > REPLY_SIZE ? { href: `/estudiante?ejercicio=responde&nivel=${chosen.level}`, label: "Otras conversaciones" } : undefined;
    return shell(<ReplyGame key={dialogues.map((d) => d.id).join("|")} level={chosen.level} dialogues={dialogues} next={next} signedIn />);
  }

  // «Mis errores»: una tanda mezclada con lo que falla (src/lib/mistakes-practice.ts), cada error con su ejercicio.
  if (one(sp.repaso) === "errores") {
    const plan = await getMistakesPlan();
    if (!plan) return empty(t("mistakesErrorTitle"), t("mistakesErrorText"));
    if (!plan.steps.length) return empty(t("mistakesEmptyTitle"), t("mistakesEmptyText"));
    const lesson = await getPracticeLesson(t("mistakesTitle"), plan.senseIds);
    const round = Number.parseInt(one(sp.ronda) ?? "0", 10) || 0;
    return shell(<MistakesPractice key={round} lesson={lesson ?? { title: t("mistakesTitle"), items: [], componentMeanings: {} }} steps={plan.steps} grammar={plan.grammar} twins={lesson ? getToneTwins(lesson) : undefined} seed={randomInt(2 ** 30)} round={round} />);
  }

  // Los favoritos solo hacen falta dentro de un ejercicio (o en el repaso de favoritas): el selector no los usa.
  let bookmarksNow: Promise<string[]> | null = null;
  const bookmarkIds = () => (bookmarksNow ??= getBookmarkIds());
  let title: string | null = null;
  let senseIds: string[] = [];

  const repaso = one(sp.repaso);
  if (repaso) {
    if (repaso === "dificiles") {
      senseIds = (await getStudentStats()).hardIds;
      title = t("modeHard");
      if (!senseIds.length) return empty(t("hardEmptyTitle"), t("hardEmptyText"));
    } else if (repaso === "favoritas") {
      senseIds = await bookmarkIds();
      title = t("favTitle");
      if (!senseIds.length) return empty(t("favEmptyTitle"), t("favNone"));
    } else if (repaso === "mazo") {
      const deck = await getDeck(one(sp.mazo) ?? "");
      if (!deck?.senseIds.length) return empty(t("deckMissingTitle"), t("deckMissingText"));
      senseIds = deck.senseIds;
      title = deck.name;
    } else if (repaso === "estas") {
      senseIds = parseWordIds(one(sp.palabras));
      title = t("modeThese");
      if (!senseIds.length) return empty(t("pickInvalid"), t("pickInvalidText"));
    } else {
      senseIds = (await getDueWords(skill)).map((d) => d.senseId);
      title = t("modeDue");
      if (!senseIds.length) return empty(t("reviewUpToDate"), t("reviewNone"));
    }
  } else if (one(sp.fuente)) {
    const plan = await planPractice(one(sp.fuente), one(sp.n), skill, one(sp.nuevas) === "no", exercise === "study", one(sp.vistas) === "si");
    if (!plan) return empty(t("pickInvalid"), t("pickInvalidText"));
    if (plan.done) return exercise === "study" ? empty(t("pickDoneStudyTitle"), t("pickDoneStudyText")) : empty(t("pickDoneTitle"), t("pickDoneText"));
    title = plan.title;
    senseIds = plan.senseIds;
  }

  if (title === null) {
    // El avance por nivel es lo más pesado (recorre todo el historial del alumno): llega después, sin retener el selector.
    const levelProgress: Promise<Record<string, SourceProgress>> = getLevelProgress("recognize").then(
      (rows) => Object.fromEntries(rows.map((p) => [`hsk-${p.level}`, { total: p.total - p.dismissed, seen: p.mastered + p.inProgress, mastered: p.mastered }])),
      () => ({}),
    );
    const blockProgress: Promise<Record<string, SourceProgress>> = getBlockProgress().catch(() => ({}));
    const [counts, themes, frequencyBlocks, radicalBlocks] = await Promise.all([hskLevelCounts(), listThemesWithProgress(), listFrequencyBlocks(), listRadicalBlocks()]);
    const levels = [1, 2, 3, 4, 5, 6, 7].map((l) => ({
      value: `hsk-${l}`,
      title: l === 7 ? t("levelBand") : t("levelName", { n: l }),
      hint: t("pickWords", { n: counts[l] ?? 0 }),
    }));
    const frequency = frequencyBlocks.map((b) => ({ value: `frecuencia-${b.id}`, title: b.title, hint: t("pickWords", { n: b.words }) }));
    const radicals = radicalBlocks.map((b) => ({ value: `radicales-${b.id}`, title: b.title, hint: t("pickWords", { n: b.words }) }));
    const themeGroups = GROUP_ORDER.map((g) => ({
      key: g,
      title: t(GROUP_KEY[g]),
      options: themes.filter((th) => th.group === g).map((th) => ({ value: `tema-${th.id}`, title: th.title, hint: t("pickWords", { n: th.words }), progress: { total: th.words, seen: th.mastered + th.inProgress, mastered: th.mastered }, icon: { name: th.icon, group: th.group }, difficulty: th.difficulty ? { level: th.difficulty, label: t(DIFFICULTY_KEY[th.difficulty]) } : undefined })),
    })).filter((g) => g.options.length > 0);
    return shell(
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 pt-4 sm:gap-6 sm:px-6 sm:pt-8">
        <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-0">
          <div>
            <h1 className="text-2xl font-semibold sm:text-3xl">{t("pickTitle")}</h1>
            <p className="mt-1 text-muted-foreground">{t("pickHint")}</p>
          </div>
          <Link href="/aprende" className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">{t("pickToLearn")}</Link>
        </header>
        <FreshAfterExit />
        <Suspense fallback={<div className="h-44 animate-pulse rounded-2xl bg-muted" aria-busy />}>
          <MemoryStrip />
        </Suspense>
        <PracticePicker replyLevels={replyLevels()} levels={levels} levelProgress={levelProgress} blockProgress={blockProgress} frequency={frequency} radicals={radicals} themeGroups={themeGroups} amounts={[...PRACTICE_AMOUNTS]} defaultAmount={DEFAULT_AMOUNT} defaultExercise={parseExerciseId(one(sp.ejercicio))} />
      </main>,
    );
  }

  const [base, bookmarks, favoriteSentences, seenWords] = await Promise.all([
    getPracticeLesson(title, senseIds),
    bookmarkIds(),
    getSentenceBookmarkIds(),
    // Solo afina qué frase sale: si falla, la práctica sigue con lo de la propia tanda.
    getSeenWords().catch(() => new Set<string>()),
  ]);
  if (!base) return empty(t("pickInvalid"), t("pickInvalidText"));
  // En todos los ejercicios sale primero la frase que junta más palabras de la tanda o ya vistas.
  const lesson = fitSentences(base, seenWords);
  // «Ordenar» parte las frases aquí, con el catálogo, y entrega al juego las piezas ya armadas.
  const orderItems = exercise === "order" ? orderItemsOf(lesson, await getLexicon(), ORDER_ADJUSTS, ORDER_NOTES) : [];
  // «Escribir» pone la guía sola en las que nunca se escribieron.
  const written = exercise === "write" ? await getWrittenIds(senseIds) : [];
  const key = `${exercise}:${title}:${senseIds.join(",")}`;
  // Semilla por visita: la misma práctica no pone la correcta siempre en el mismo sitio.
  // Sale del servidor para que el render y la hidratación barajen igual.
  const seed = randomInt(2 ** 30);
  // «Escuchar» y «¿Cómo se lee?» completan sus opciones con palabras ya vistas que suenan parecido.
  const soundAlikes = exercise === "listen" || exercise === "sounds" ? await getSoundAlikes(lesson, seededRng(seed), exercise === "sounds") : null;
  // «Completar», con otras ya vistas del mismo tipo de palabra.
  const cloze = exercise === "fill" ? await getClozeMaterial(lesson, seededRng(seed)) : undefined;
  // «Frases» y «Teclear» se arman aquí: necesitan el catálogo para partir las frases y las de otros niveles para las opciones.
  const wordSentences = exercise === "sentences" || exercise === "type" ? entriesOfLesson(lesson, await getLexicon()) : [];
  return shell(
    exercise === "study" ? (
      <StudySheet key={key} lesson={lesson} signedIn bookmarked={bookmarks} />
    ) : exercise === "pair" ? (
      <PairingGame key={key} seed={seed} lesson={lesson} spares={getSpareCards(lesson, seededRng(seed))} signedIn />
    ) : exercise === "order" ? (
      <OrderGame key={key} seed={seed} lesson={lesson} signedIn items={orderItems} />
    ) : exercise === "sentences" ? (
      <SentenceListeningGame key={key} lesson={lesson} signedIn questions={buildSentenceQuestions(wordSentences, [...getEntries(), ...wordSentences.flat()], seededRng(seed))} />
    ) : exercise === "type" ? (
      <TypeWordGame key={key} lesson={lesson} signedIn questions={withCharNotes(buildTypeQuestions(wordSentences, getSyllables(), seededRng(seed)))} />
    ) : exercise === "pinyin" ? (
      <PinyinGame key={key} lesson={lesson} signedIn />
    ) : exercise === "sounds" ? (
      <SoundsGame key={key} seed={seed} lesson={lesson} others={soundAlikes?.others} signedIn />
    ) : exercise === "choose" ? (
      <ChooseGame key={key} seed={seed} lesson={lesson} signedIn />
    ) : exercise === "fill" ? (
      <ClozeGame key={key} seed={seed} lesson={lesson} signedIn material={cloze} />
    ) : exercise === "listen" ? (
      <ListeningGame key={key} seed={seed} lesson={lesson} signedIn {...soundAlikes} />
    ) : exercise === "tones" ? (
      <TonePractice key={key} lesson={lesson} twins={getToneTwins(lesson)} signedIn />
    ) : exercise === "card" ? (
      <StudyCard key={key} lesson={lesson} signedIn bookmarked={bookmarks} favoriteSentences={favoriteSentences} />
    ) : (
      <WriteGame key={key} lesson={lesson} signedIn written={written} bookmarked={bookmarks} />
    ),
  );
}
