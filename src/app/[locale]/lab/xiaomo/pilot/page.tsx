import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/empty-state";
import { GrammarGameAiBench } from "@/components/lab/grammar-game-bench";
import { Empty } from "@/components/manage/shell";
import { CardBack } from "@/components/present/card-back";
import { ChooseGame } from "@/components/student/choose-game";
import { SoundsGame } from "@/components/student/sounds-game";
import { ClozeGame } from "@/components/student/cloze-game";
import { GrammarGame } from "@/components/student/grammar-game";
import { ListeningGame } from "@/components/student/listening-game";
import { OrderGame } from "@/components/student/order-game";
import { PairingGame } from "@/components/student/pairing-game";
import { PinyinGame } from "@/components/student/pinyin-game";
import { ReplyGame } from "@/components/student/reply-game";
import { StudyCard } from "@/components/student/study-card";
import { StudySheet } from "@/components/student/study-sheet";
import { TonePractice } from "@/components/student/tone-practice";
import { getEntries, getSpareCards, getSyllables, getToneTwins, lessonOf, withCharNotes, writeLessonOf } from "@/lib/practice-sentences-data";
import { buildQuestionsFor as buildSentenceQuestions } from "@/lib/listen-sentence";
import { SentenceListeningGame } from "@/components/student/sentence-listening-game";
import { buildQuestionsFor as buildTypeQuestions } from "@/lib/type-word";
import { TypeWordGame } from "@/components/student/type-word-game";
import { WriteGame } from "@/components/student/write-game";
import { getDemoLesson } from "@/lib/demo-lesson";
import { buildSession as buildGrammarSession, flattenPoints, type GrammarPoint } from "@/lib/grammar-practice";
import { seededRng } from "@/lib/pairing";
import { buildQuestions as buildOrderQuestions } from "@/lib/order";
import { ORDER_NOTES } from "@/lib/order-adjusts";
import type { Dialogue } from "@/lib/dialogue";
import dialogueData from "../../../../../../contenido/dialogos/muestra.json";
import grammarData from "../../../../../../contenido/gramatica-hsk1-piloto.json";
import { BENCH_LEXICON, BENCH_WORDS, benchLesson, benchLongLesson, benchPairsLesson, benchPairsLongLesson, BENCH_ALIKES, benchCloze, benchListenLesson, benchOrder, benchPinyinLesson, benchSoundsLesson, benchToneLesson } from "@/lib/xiaomo-bench-sample";

// Banco de pruebas del piloto v0.9: las pantallas REALES de práctica con la lección de
// ejemplo y sin sesión (signedIn = false: no guardan nada ni llaman a la base). Sirve para
// ver y probar la pantalla de resultados con Xiaomo sin necesitar una cuenta de alumno.
// ?p=tarjeta | ficha | parejas | oir | tonos | cultura | vacio-alumno | vacio-docente
//   | pinyin | pinyin-largas | tonos-largas | parejas-largas | ordenar | ordenar-largas | completar | completar-largas | elegir | elegir-largas | sonidos | sonidos-largas | escribir | responde | gramatica | gramatica-ia
// parejas20: cuatro rondas con 20 palabras fijas; con &fuente=x&n=20 el final ofrece «20 palabras más».
// gramatica: 5 consignas HSK 1 con semilla fija (siempre las mismas), sin sesión.
// gramatica-ia: las consignas de 想 y 很 con la revisión de la IA simulada (no llama a DeepSeek).
// pinyin, ordenar, completar y elegir son los otros cuatro ejercicios objetivos: usan los
// componentes reales con datos de ejemplo fijos (src/lib/xiaomo-bench-sample.ts), sin base
// de datos y sin guardar nada (signedIn = false), para que las pruebas sepan la respuesta.
// parejas, oir y tonos incluyen su FeedbackPanel (correcto/incorrecto); cultura muestra
// el reverso con una nota cultural de ejemplo (si la lección no trae ninguna se le inventa una aquí).
export const metadata: Metadata = {
  title: "Xiaomo · pantallas piloto · prueba · Renshi",
  robots: { index: false },
};

export default function Page({ params, searchParams }: PageProps<"/[locale]/lab/xiaomo/pilot">) {
  return (
    <Suspense fallback={<main className="flex-1" aria-busy />}>
      <Pilot params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Pilot({ params, searchParams }: Pick<PageProps<"/[locale]/lab/xiaomo/pilot">, "params" | "searchParams">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { p, palabras } = await searchParams;
  switch (p) {
    case "pinyin": return <PinyinGame lesson={benchLesson()} />;
    case "pinyin-largas": return <PinyinGame lesson={benchPinyinLesson()} />;
    case "tonos-largas": { const lesson = benchToneLesson(); return <TonePractice lesson={lesson} twins={getToneTwins(lesson)} />; }
    case "completar": return <ClozeGame lesson={benchLesson()} />;
    case "completar-largas": return <ClozeGame {...benchCloze()} />;
    case "elegir": return <ChooseGame lesson={benchLesson()} />;
    case "elegir-largas": return <ChooseGame lesson={benchLongLesson()} />;
    case "oir-parecidas": return <ListeningGame lesson={benchListenLesson()} others={BENCH_ALIKES} />;
    // Las doce conversaciones, de HSK 1 a 3.
    case "responde": return <ReplyGame level={1} dialogues={dialogueData.dialogues as Dialogue[]} />;
    // Frases reales de HSK 1 a 3: la que se distingue por una palabra, una corta y las más largas del temario.
    case "frases": {
      const wanted = ["这附近有超市吗？", "我生病了。", "世界就像一本书，不旅游的人只读了一页。", "今天的小饭馆明天就可以变成大饭店了。", "我们可以在二月二十八日三时左右见面吗？", "高铁比火车快很多。"];
      const pool = getEntries();
      const questions = buildSentenceQuestions(wanted.map((zh) => pool.filter((e) => e.zh === zh).slice(0, 1)), pool, seededRng(1));
      return <SentenceListeningGame lesson={lessonOf("Frases", questions.map((q) => q.card))} questions={questions} />;
    }
    // Una de cada caso: dos y tres caracteres, ü y erhua, uno solo, la palabra repetida, sin nada que elegir y la frase más larga.
    case "teclear": {
      // El banco no trae las frases con erhua (su pinyin tiene una sílaba menos); en Practicar sí salen.
      const erhua = { id: "n1-一点儿-0", level: 1, hanzi: "一点儿", pinyin: "yìdiǎnr", meaning: "un poco; un poquito", zh: "我想喝一点儿水。", zhPinyin: "Wǒ xiǎng hē yìdiǎnr shuǐ.", es: "Quiero beber un poco de agua.", tiles: [] };
      const words = ["酒店", "教室", "坐", "女儿", "一点儿", "一边", "图书馆", "聊"].map((h) => h === erhua.hanzi ? [erhua] : getEntries().filter((e) => e.hanzi === h));
      const questions = withCharNotes(buildTypeQuestions(words, getSyllables(), seededRng(4)));
      return <TypeWordGame lesson={lessonOf("Teclear", questions.map((q) => q.card))} questions={questions} />;
    }
    // De uno a cuatro caracteres; con &palabras=水,朋友 salen esas (las que estén en HSK 1 a 3).
    case "escribir": {
      const wanted = typeof palabras === "string" ? palabras.split(",").slice(0, 40) : ["水", "朋友", "图书馆", "不好意思"];
      return <WriteGame lesson={writeLessonOf(wanted)} />;
    }
    case "parejas-largas": { const lesson = benchPairsLongLesson(); return <PairingGame lesson={lesson} spares={getSpareCards(lesson, seededRng(1))} />; }
    case "parejas20": return <PairingGame lesson={benchPairsLesson()} />;
    case "sonidos": return <SoundsGame lesson={benchLesson()} />;
    case "sonidos-largas": return <SoundsGame lesson={benchSoundsLesson()} others={BENCH_ALIKES} />;
    case "gramatica": return <GrammarGame items={buildGrammarSession(5, seededRng(1))} />;
    case "gramatica-todas": return <GrammarGame items={flattenPoints(grammarData.points as GrammarPoint[])} />;
    case "gramatica-ia": return <GrammarGameAiBench items={flattenPoints(grammarData.points as GrammarPoint[]).filter((i) => /^(xiang-yao|hen-adjetivo)-/.test(i.prompt.id ?? ""))} />;
    case "ordenar": {
      const cards = BENCH_WORDS.map((w, i) => ({ id: `n${i}`, hanzi: w.hanzi, pinyin: w.pinyin, meaning: w.es, sentences: [{ zh: w.sentence.zh, pinyin: w.sentence.pinyin, es: w.sentence.es }] }));
      return <OrderGame lesson={benchLesson()} items={buildOrderQuestions(cards, BENCH_LEXICON)} />;
    }
    case "ordenar-largas": {
      const { lesson, cards, adjusts } = benchOrder();
      return <OrderGame lesson={lesson} items={buildOrderQuestions(cards, BENCH_LEXICON, adjusts, ORDER_NOTES)} />;
    }
  }
  const lesson = await getDemoLesson();
  if (!lesson) notFound();
  switch (p) {
    case "ficha": return <StudySheet lesson={lesson} />;
    case "parejas": return <PairingGame lesson={lesson} spares={getSpareCards(lesson, seededRng(1))} />;
    case "oir": return <ListeningGame lesson={lesson} />;
    case "tonos": return <TonePractice lesson={lesson} twins={getToneTwins(lesson)} />;
    case "cultura": {
      const base = lesson.items.find((i) => i.word.culturalNote) ?? lesson.items[0];
      const item = base.word.culturalNote ? base : { ...base, word: { ...base.word, culturalNote: { es: "Nota cultural de ejemplo para probar la aparición de Xiaomo.", en: "Sample cultural note to test Xiaomo's appearance." } } };
      return (
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
          <CardBack mascot item={item} showPinyin showTranslations={false} lang="es" noteTerms={lesson.noteTerms} />
        </main>
      );
    }
    case "vacio-alumno": return <main className="mx-auto w-full max-w-md flex-1 px-4 py-8"><EmptyState>Todavía no hay palabras difíciles. Cuando practiques, las que cuesten aparecerán aquí.</EmptyState></main>;
    case "vacio-docente": return <main className="mx-auto w-full max-w-md flex-1 px-4 py-8"><Empty mascot>Aún no tienes lecciones propias. Copia una colección o crea una.</Empty></main>;
    default: return <StudyCard lesson={lesson} />;
  }
}
