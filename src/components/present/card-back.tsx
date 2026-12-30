"use client";

import { XiaomoMoment } from "@/components/mascot/XiaomoMoment";
import { useId, useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { ChevronDown, Languages, Type, Volume2, X } from "lucide-react";
import { RiceLines } from "@/components/hanzi/calligraphy-grid";
import { StrokeArt } from "@/components/hanzi/stroke-art";
import { Button } from "@/components/ui/button";
import type { Bilingual, LessonItem, NoteTerm, Sentence } from "@/lib/lesson-types";
import { categoryLabel, studentLabels, type ContentLanguage, type StudentLabels } from "@/lib/student-labels";
import { segmentHan } from "@/lib/note-terms";
import { findTranslation } from "@/lib/sentence-highlight";
import { speakChinese } from "@/lib/speech";
import type { SentenceMode } from "./sentence-mode-store";
import { Marked } from "@/components/student/practice/example-sentence";
import { ExplainWord } from "@/components/student/explain-word";
import { SentenceBookmarkButton } from "@/components/student/sentence-bookmark-button";
import { cn } from "@/lib/utils";
import { RADICALS, radicalHint } from "@/lib/radicals";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";


// Resalta la palabra clave (rojo suave, único uso del rojo) en frases, matices
// y notas culturales. En texto chico (`small`) usa un rojo algo más oscuro:
// el suave no llega al contraste 4.5:1 que pide el texto normal.
function NoteTermHelp({ term, lang, labels }: { term: NoteTerm; lang: ContentLanguage; labels: StudentLabels }) {
  return (
    <Popover.Root>
      <Popover.Trigger
        openOnHover
        delay={350}
        closeDelay={150}
        className="rounded-sm font-hanzi text-foreground underline decoration-primary decoration-dotted underline-offset-4 outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
      >
        {term.hanzi}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={8} className="z-50">
          <Popover.Popup className="w-[min(18rem,calc(100vw-2rem))] rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-xl outline-none">
            <div className="flex items-start justify-between gap-3">
              <Popover.Title className="text-lg font-medium">{term.pinyin}</Popover.Title>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" aria-label={labels.listenWord} onClick={() => speakChinese(term.hanzi)}>
                  <Volume2 />
                </Button>
                <Popover.Close className="inline-flex size-8 items-center justify-center rounded-lg hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring" aria-label={labels.close}>
                  <X className="size-4" />
                </Popover.Close>
              </div>
            </div>
            {/* Un carácter citado que no es palabra del catálogo solo trae su pinyin. */}
            {term.meaning[lang] && <Popover.Description className="mt-2 text-sm">{term.meaning[lang]}</Popover.Description>}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function Highlighted({
  text,
  keyword,
  small,
  noteTerms,
  lang,
  labels,
}: {
  text: string;
  keyword: string;
  small?: boolean;
  noteTerms?: Record<string, NoteTerm>;
  lang?: ContentLanguage;
  labels?: StudentLabels;
}) {
  if (noteTerms && lang && labels) {
    return (
      <>
        {text.split(/(\p{Script=Han}+)/gu).map((part, i) =>
          // Una cita larga (一边吃饭一边聊天) se parte en sus palabras; cada una abre su ayuda.
          segmentHan(part, (piece) => piece === keyword || piece in noteTerms).map((piece, j) => {
            const key = `${i}-${j}`;
            if (piece.text === keyword)
              return <span key={key} className={cn("whitespace-nowrap", small ? "text-keyword-text" : "text-keyword")}>{piece.text}</span>;
            const term = piece.term ? noteTerms[piece.text] : undefined;
            return term ? <NoteTermHelp key={key} term={term} lang={lang} labels={labels} /> : <span key={key}>{piece.text}</span>;
          }),
        )}
      </>
    );
  }
  const parts = text.split(keyword);
  return (
    <>
      {parts.map((part, i) => (
        <span key={i}>
          {part}
          {i < parts.length - 1 && (
            <span lang="zh-Hans" className={cn("whitespace-nowrap", small ? "text-keyword-text" : "text-keyword")}>{keyword}</span>
          )}
        </span>
      ))}
    </>
  );
}

/**
 * Frase en chino: la palabra clave resalta como siempre y las demás palabras
 * (las que están en `noteTerms`) abren su ayuda con un toque o el cursor. Se
 * parte primero por la palabra clave, así una palabra más larga que la
 * contiene no le quita el resaltado.
 */
export function SentenceText({
  text,
  keyword,
  noteTerms,
  lang,
  labels,
}: {
  text: string;
  keyword: string;
  noteTerms?: Record<string, NoteTerm>;
  lang: ContentLanguage;
  labels: StudentLabels;
}) {
  if (!noteTerms) return <Highlighted text={text} keyword={keyword} />;
  const parts = text.split(keyword);
  return (
    <>
      {parts.map((part, i) => (
        <span key={i}>
          {segmentHan(part, (piece) => piece in noteTerms).map((piece, j) => {
            const term = piece.term ? noteTerms[piece.text] : undefined;
            return term ? <NoteTermHelp key={j} term={term} lang={lang} labels={labels} /> : <span key={j}>{piece.text}</span>;
          })}
          {i < parts.length - 1 && <span lang="zh-Hans" className="whitespace-nowrap text-keyword">{keyword}</span>}
        </span>
      ))}
    </>
  );
}

function SentenceRow({
  sentence,
  keyword,
  meaning,
  index,
  showPinyin,
  showTranslations,
  lang,
  labels,
  mode,
  master,
  noteTerms,
  favorites,
  dense = false,
}: {
  /** Ids de las frases favoritas del alumno; si viene, cada frase de la base lleva su corazón. */
  favorites?: string[];
  /** Repaso en celular (< sm): sin número, corazón arriba a la derecha y botones planos al pie. */
  dense?: boolean;
  sentence: Sentence;
  keyword: string;
  /** Para pintar en la traducción lo que equivale a la palabra. */
  meaning: Bilingual;
  noteTerms?: Record<string, NoteTerm>;
  index: number;
  showPinyin: boolean;
  /** En modo 中文 revela las traducciones; en ES/EN, el chino. */
  showTranslations: boolean;
  lang: ContentLanguage;
  labels: StudentLabels;
  mode: SentenceMode;
  master: boolean;
}) {
  const [pinyinOverride, setPinyinOverride] = useState<boolean | null>(null);
  const [revealOverride, setRevealOverride] = useState<boolean | null>(null);
  const pinyinVisible = pinyinOverride ?? showPinyin;
  const revealed = revealOverride ?? showTranslations;
  const pinyinId = useId();
  const revealId = useId();
  // Frases en español o inglés primero: la clase intenta decirla en chino y
  // se revela. Si la frase no tiene ese idioma (p. ej. una propia sin
  // traducir), se usa el otro; si no tiene ninguno, se muestra en chino.
  const prompt = mode === "zh" ? "" : sentence[mode] || sentence[mode === "es" ? "en" : "es"];
  const chineseFirst = mode === "zh" || !prompt;
  const other: ContentLanguage = lang === "es" ? "en" : "es";
  const btn = cn(
    "h-14 w-full flex-col gap-0.5 px-0 sm:size-9 sm:h-9 sm:flex-row sm:gap-1.5",
    // Planos en celular: texto gris con icono en línea, sin borde ni fondo; dorado si está activo.
    dense && "max-sm:h-11 max-sm:w-auto max-sm:flex-1 max-sm:flex-row max-sm:gap-1.5 max-sm:border-transparent! max-sm:bg-transparent! max-sm:font-normal max-sm:text-muted-foreground max-sm:aria-pressed:text-primary",
  );
  const dn = dense ? "max-sm:order-2" : undefined;
  const short = (text: string) => <span className="text-xs font-normal sm:hidden" aria-hidden>{text}</span>;
  // Solo las frases de la base común (clave «s:<id>») se pueden guardar.
  const favoriteId = favorites && sentence.key?.startsWith("s:") ? sentence.key.slice(2) : null;
  const pinyinButton = (
    <Button
      variant={pinyinVisible ? "secondary" : "outline"}
      className={btn}
      aria-label={pinyinVisible ? labels.hidePinyin : labels.showPinyin}
      aria-pressed={pinyinVisible}
      aria-controls={pinyinId}
      onClick={() => setPinyinOverride(!pinyinVisible)}
    >
      <Type className="size-5 sm:size-4" />
      {short(labels.pinyinShort)}
    </Button>
  );
  const pinyinLine = pinyinVisible && (
    <p id={pinyinId} lang="zh-Latn" className={cn("mt-1 text-[clamp(1rem,1.6vw,1.375rem)] text-muted-foreground", dn)}>{sentence.pinyin}</p>
  );
  const chinese = (
    <p lang="zh-Hans" className={cn("text-left font-hanzi text-[clamp(1.5rem,3.2vw,2.75rem)] leading-tight", dense && favoriteId && "max-sm:pr-10")}>
      <SentenceText text={sentence.zh} keyword={keyword} noteTerms={noteTerms} lang={lang} labels={labels} />
    </p>
  );
  const translated = (l: ContentLanguage) => <Marked text={sentence[l]} span={findTranslation(sentence, meaning[l], l)} className="text-keyword-text" />;
  // El estado de revisión de la frase (sentences.status) no se muestra aquí:
  // es información editorial interna, no material de clase.
  return (
    // La frase maestra resalta con el fondo claro de la tarjeta y una franja
    // de acento; el rojo queda solo para la palabra clave.
    <li
      className={cn(
        "relative flex gap-4 border-t border-border px-5 py-4 first:border-t-0",
        dense && "max-sm:px-4 max-sm:py-3",
        master && "bg-card before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-primary/70",
      )}
    >
      {/* Número y, debajo, el corazón de favorita: guardar es una marca de la frase, no una acción sobre su contenido. */}
      <div className={cn("flex shrink-0 flex-col items-center gap-1", favoriteId ? "w-11" : "w-7", dense && "max-sm:contents")}>
        <span className={cn("mt-2 flex size-7 items-center justify-center rounded-full bg-muted text-sm text-muted-foreground", dense && "max-sm:hidden")}>
          {index + 1}
        </span>
        {favoriteId && (
          <SentenceBookmarkButton sentenceId={favoriteId} initial={favorites?.includes(favoriteId) ?? false} className={cn("border-transparent bg-transparent", dense && "max-sm:absolute max-sm:top-0 max-sm:right-0")} />
        )}
      </div>
      <div className={cn("min-w-0 flex-1", dense && "max-sm:flex max-sm:flex-col")}>
        {master && <p className="mb-1 text-xs font-medium tracking-wide text-primary uppercase">{labels.masterSentence}</p>}
        <div className={cn("flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between", dense && "max-sm:contents")}>
          {chineseFirst ? chinese : <p className={cn("text-left text-[clamp(1.25rem,2.4vw,2rem)] leading-snug", dense && favoriteId && "max-sm:pr-10")}>{prompt}</p>}
          {/* Audio siempre primero. En 中文: pinyin y traducción; en ES/EN: chino y pinyin. */}
          <div className={cn("grid grid-cols-3 gap-2 sm:flex sm:shrink-0", dense && "max-sm:order-3 max-sm:mt-3 max-sm:flex max-sm:gap-0 max-sm:border-t max-sm:border-border max-sm:pt-1")}>
            <Button variant="outline" className={btn} aria-label={labels.listenSentence} onClick={() => speakChinese(sentence.zh)}>
              <Volume2 className="size-5 sm:size-4" />
              {short(labels.audioShort)}
            </Button>
            {chineseFirst ? (
              <>
                {pinyinButton}
                <Button
                  variant={revealed ? "secondary" : "outline"}
                  className={btn}
                  aria-label={revealed ? labels.hideTranslation : labels.showTranslation}
                  aria-pressed={revealed}
                  aria-controls={revealId}
                  onClick={() => setRevealOverride(!revealed)}
                >
                  <Languages className="size-5 sm:size-4" />
                  {short(labels.translationShort)}
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant={revealed ? "secondary" : "outline"}
                  className={btn}
                  aria-label={revealed ? labels.hideChinese : labels.showChinese}
                  aria-pressed={revealed}
                  aria-controls={revealId}
                  onClick={() => setRevealOverride(!revealed)}
                >
                  <span lang="zh-Hans" className="font-hanzi text-lg sm:text-base">中</span>
                  {short(labels.chineseShort)}
                </Button>
                {pinyinButton}
              </>
            )}
          </div>
        </div>
        {chineseFirst ? (
          <>
            {pinyinLine}
            {/* Traducción en los dos idiomas: a veces se entiende mejor en inglés (Ever). */}
            {revealed && (
              <div id={revealId} className={cn("mt-1 text-[clamp(1rem,1.6vw,1.375rem)]", dn)}>
                {sentence[lang] && <p lang={lang}>{translated(lang)}</p>}
                {sentence[other] && <p lang={other} className="text-muted-foreground">{translated(other)}</p>}
              </div>
            )}
          </>
        ) : (
          <>
            {revealed && <div id={revealId} className={cn("mt-2", dn)}>{chinese}</div>}
            {pinyinLine}
          </>
        )}
      </div>
    </li>
  );
}

// ── Cómo se forma ────────────────────────────────────────────────────────
type Part = { char: string; role: "semantic" | "phonetic" | "other"; pinyin: string | null };
type Formula = { char: string; pinyin: string | null; parts: Part[] };

// Descripciones de estructura (⿰⿱…) de Make Me a Hanzi.
const IDC = /[⿰-⿻]/g;

/**
 * Fórmula de un carácter a partir de sus datos. Una pieza anidada (⿱旦寸)
 * se aplana en sus caracteres (旦 + 寸). Si falta una pieza (？) o no hay
 * datos, no hay fórmula: una a medias enseñaría algo falso.
 */
export function buildFormula(char: string, info: LessonItem["characters"][number]["info"]): Formula[] {
  const comps = info?.components ?? [];
  if (!comps.length || comps.some((p) => p.char.includes("？"))) return [];
  const parts = comps.flatMap((p): Part[] =>
    p.char.length > 1
      ? [...p.char.replace(IDC, "")].map((ch) => ({ char: ch, role: "other", pinyin: null }))
      : [{ char: p.char, role: p.role, pinyin: p.role !== "phonetic" && RADICALS[p.char] ? null : p.pinyin }],
  );
  return [{ char, pinyin: info?.pinyin[0] ?? null, parts }];
}

/** Una pieza: el hanzi y, debajo, su pinyin chiquito (el nombre con que se dice en clase). */
export function Piece({ char, pinyin, className }: { char: string; pinyin: string | null; className?: string }) {
  const hint = radicalHint(char);
  const body = (
    <>
      <span lang="zh-Hans" className={className}>{char}</span>
      <span lang="zh-Latn" className="mt-1 font-sans text-[0.45em] text-muted-foreground">{pinyin ?? " "}</span>
    </>
  );
  if (!hint) return <span className="inline-flex flex-col items-center">{body}</span>;
  // Radical sin significado propio: el tooltip explica qué es. Con foco de
  // teclado también se abre; el hover sube el fondo para que se note que hay algo.
  return (
    <Tooltip>
      <TooltipTrigger
        render={<span tabIndex={0} />}
        className="-mx-1 inline-flex cursor-help flex-col items-center rounded-md px-1 outline-none transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
      >
        {body}
      </TooltipTrigger>
      <TooltipContent className="font-sans">
        <p className="font-medium">{hint.title}</p>
        <p className="text-background/70">{hint.note}</p>
      </TooltipContent>
    </Tooltip>
  );
}

type CardBackProps = {
  item: LessonItem;
  showPinyin: boolean;
  showTranslations: boolean;
  /** En qué idioma empiezan las frases (barra de la presentación). */
  sentenceMode?: SentenceMode;
  /** Idioma del contenido para los alumnos (no el de la interfaz). */
  lang: ContentLanguage;
  noteTerms?: Record<string, NoteTerm>;
  /** Ids de las frases favoritas del alumno con cuenta; sin esto no hay corazón en las frases. */
  favoriteSentences?: string[];
  footer?: React.ReactNode;
  /** Solo la primera frase a la vista; el resto detrás de «Ver más ejemplos» (la tarjeta del alumno en móvil). */
  collapseExamples?: boolean;
  /** Xiaomo junto a la nota cultural cuando el alumno la abre. Solo en pantallas del alumno; nunca en la presentación. */
  mascot?: boolean;
  /**
   * Repaso en celular (< sm): cabecera en una fila (casilla + pinyin) con el
   * significado debajo y «Cómo se forma» plegado. Desde sm no cambia nada.
   */
  dense?: boolean;
  /** Acción extra junto al audio de la palabra (p. ej. el corazón de favorita), solo en celular. */
  headerAction?: React.ReactNode;
  /** Control a la derecha del título «Frases en contexto» (p. ej. el pinyin de todas las frases). */
  examplesAction?: React.ReactNode;
  /** «Explicar» bajo las frases, para el alumno con cuenta. El matiz sale ahí y deja de ir en los detalles. */
  explain?: boolean;
};

type Detail = "nuance" | "uses" | "culture";

/** Título de cada zona del reverso: el mismo en las dos columnas para que alineen. */
export const SECTION_TITLE = "text-sm font-medium text-muted-foreground";

function DetailDisclosure({
  label,
  open,
  onToggle,
  children,
  dense = false,
}: {
  label: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  dense?: boolean;
}) {
  return (
    <section className="border-b border-border last:border-b-0">
      <button
        type="button"
        className={cn("flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left font-medium", dense && "max-sm:min-h-12 max-sm:px-0 max-sm:text-primary")}
        onClick={onToggle}
        aria-expanded={open}
      >
        {label}
        <ChevronDown className={cn("size-4 shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      {open && <div className={cn("px-5 pb-4 text-sm leading-relaxed", dense && "max-sm:px-0 max-sm:text-muted-foreground")}>{children}</div>}
    </section>
  );
}

export function CardBack({ item, showPinyin, showTranslations, sentenceMode = "zh", lang, noteTerms, favoriteSentences, footer, mascot = false, collapseExamples = false, dense = false, headerAction, examplesAction, explain = false }: CardBackProps) {
  // En un radical el matiz lleva los ejemplos: se muestra abierto.
  const [detail, setDetail] = useState<Detail | null>(item.word.senses[item.senseIndex]?.category === "radical" ? "nuance" : null);
  // Solo en el repaso del celular: «Cómo se forma» empieza plegado.
  const [formulaOpen, setFormulaOpen] = useState(false);
  const labels = studentLabels(lang);
  const { word, senseIndex } = item;
  const sense = word.senses[senseIndex];
  const otherSenses = word.senses.filter((_, i) => i !== senseIndex);
  const formulas = item.characters.flatMap((c) => buildFormula(c.char, c.info));

  // En escritorio solo se desplazan las dos zonas inferiores: la palabra y su
  // composición permanecen visibles mientras la docente recorre la ficha.
  const explained = explain && item.order !== undefined && sense.category !== "radical" ? item.order : undefined;
  const nuance = sense.nuance && <Highlighted text={sense.nuance[lang]} keyword={word.hanzi} small noteTerms={noteTerms} lang={lang} labels={labels} />;
  const hasDetails = Boolean((sense.nuance && explained === undefined) || word.culturalNote || otherSenses.length);

  return (
    <div className="mx-auto h-full w-full max-w-6xl">
      {/* Bajo lg, filas de alto natural: con filas auto y h-full, el grid
          aplasta a 0 las secciones con overflow-hidden cuando no cabe todo. */}
      <div className="grid h-full min-h-0 auto-rows-max gap-4 overflow-y-auto lg:auto-rows-auto lg:grid-cols-[minmax(0,1.85fr)_minmax(17rem,1fr)] lg:grid-rows-[auto_minmax(0,1fr)] lg:overflow-hidden">
        <header data-testid="card-word-header" className={cn("flex flex-col items-start gap-4 border-b border-border pb-4 sm:flex-row sm:items-center sm:gap-6 lg:col-start-1 lg:row-start-1", formulas.length === 0 && "lg:col-span-2", dense && "max-sm:flex-row max-sm:flex-wrap max-sm:items-center max-sm:gap-x-4 max-sm:gap-y-2")}>
          <div className="flex shrink-0 gap-1">
            {item.characters.map((c, i) =>
              c.strokes ? (
                // Key con índice: un carácter repetido (爸爸) duplicaría la key y
                // React no desmontaría la casilla vieja (fantasma en la tarjeta).
                // En el repaso del celular la casilla crece y lleva la retícula 米;
                // desde sm el envoltorio desaparece (`contents`) y todo queda como antes.
                <span
                  key={`${i}-${c.char}`}
                  className={cn(
                    "relative",
                    dense ? cn("max-sm:block max-sm:rounded-lg max-sm:border max-sm:border-grid-line max-sm:bg-card", item.characters.length > 1 ? "max-sm:size-[4.5rem]" : "max-sm:size-[5.5rem]", "sm:contents") : "contents",
                  )}
                >
                  {dense && <RiceLines className="max-sm:p-0 sm:hidden" />}
                  <StrokeArt
                    strokes={c.strokes}
                    roles={c.info?.strokeRoles ?? []}
                    mode="static"
                    className={cn("size-[clamp(4rem,8vw,7rem)] rounded-lg border border-grid-line bg-card p-2", dense && "max-sm:relative max-sm:size-full max-sm:border-0 max-sm:bg-transparent")}
                    title={c.char}
                  />
                </span>
              ) : (
                <span key={`${i}-${c.char}`} lang="zh-Hans" className="font-hanzi text-6xl sm:text-7xl">{c.char}</span>
              ),
            )}
          </div>
          <div className={cn("min-w-0", dense && "max-sm:contents")}>
            <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1", dense && "max-sm:min-w-0 max-sm:flex-1")}>
              <p lang="zh-Latn" className="text-[clamp(1.625rem,4vw,3.5rem)] leading-none [overflow-wrap:anywhere]">{sense.pinyin}</p>
              <Button variant="ghost" size="icon-lg" aria-label={labels.listenWord} onClick={() => speakChinese(word.hanzi)}>
                <Volume2 />
              </Button>
              {headerAction && <span className="sm:hidden">{headerAction}</span>}
              <span title={labels.hskNote} className={cn("rounded-md bg-muted px-2 py-0.5 text-sm text-muted-foreground", dense && "max-sm:basis-full max-sm:bg-transparent max-sm:p-0 max-sm:text-xs")}>
                {/* HSK 3.0 agrupa 7, 8 y 9 en una banda: en la base es 7. */}
                {/* Sin nivel: palabras fuera del temario (sin HSK, no «HSK 0»). */}
                {word.hsk ? `HSK ${word.hsk === 7 ? "7–9" : word.hsk}` : labels.noHsk}
                {sense.category && ` · ${categoryLabel(sense.category, labels)}`}
              </span>
            </div>
            <p className={cn("mt-2 text-[clamp(1.5rem,2.6vw,2.25rem)] leading-tight", dense && "max-sm:mt-0 max-sm:w-full max-sm:basis-full")}>{sense.meaning[lang]}</p>
            {lang !== "en" && (
              <p className="hidden text-[clamp(1rem,1.6vw,1.375rem)] text-muted-foreground sm:block">{sense.meaning.en}</p>
            )}
          </div>
        </header>

        <div className="grid gap-4 lg:contents">
          {/* Cómo se forma: la fórmula en color (radical verde, fonético azul)
              con el pinyin de cada pieza debajo, para poder nombrarla en clase
              ("el de kǒu"). Sin glosas. Si los datos de un carácter están
              incompletos, su fórmula no se muestra: a medias enseñaría mal. */}
          {formulas.length > 0 && (
            <section aria-label={labels.howItsBuilt} className={cn("flex flex-wrap gap-x-10 gap-y-3 border-b border-border pb-4 lg:col-start-2 lg:row-start-1 lg:border-l lg:pl-6 lg:pr-24", dense && "max-sm:gap-y-0 max-sm:pb-0")}>
              {dense && (
                <button
                  type="button"
                  className="flex min-h-11 w-full items-center justify-between gap-3 text-left text-sm font-medium text-primary sm:hidden"
                  aria-expanded={formulaOpen}
                  onClick={() => setFormulaOpen(!formulaOpen)}
                >
                  {labels.howItsBuilt}
                  <ChevronDown className={cn("size-4 shrink-0 transition-transform", formulaOpen && "rotate-180")} aria-hidden />
                </button>
              )}
              <h2 className={cn("w-full", SECTION_TITLE, dense && "max-sm:hidden")}>{labels.howItsBuilt}</h2>
              {formulas.map((f, i) => (
                // Key con índice: dos caracteres repetidos darían dos fórmulas con
                // la misma key (爸爸 → 两 fórmulas de 爸).
                <p key={`${i}-${f.char}`} className={cn("flex items-start gap-x-2 font-hanzi text-[clamp(1.4rem,2.4vw,2.25rem)] leading-none", dense && !formulaOpen && "max-sm:hidden")}>
                  <Piece char={f.char} pinyin={f.pinyin} />
                  <span className="pt-[0.15em] text-[0.6em] text-muted-foreground">=</span>
                  {f.parts.map((p, i) => (
                    <span key={i} className="flex items-start gap-x-2">
                      {i > 0 && <span className="pt-[0.15em] text-[0.6em] text-muted-foreground">+</span>}
                      <Piece
                        char={p.char}
                        pinyin={p.pinyin}
                        className={cn(p.role === "semantic" && "text-radical", p.role === "phonetic" && "text-phonetic")}
                      />
                    </span>
                  ))}
                </p>
              ))}
            </section>
          )}

          {/* Palabra del catálogo sin frases (casi todo HSK 4–9): en vez de un
              hueco, una consigna para la clase. Usar la palabra enseña más que
              reconocerla. (Las palabras propias de la docente, cuando existan,
              saldrán sin consigna: decisión de Ever.) */}
          <section data-testid="card-examples" aria-label={labels.examples} className="min-w-0 lg:col-start-1 lg:row-start-2 lg:overflow-y-auto lg:pr-1">
            {examplesAction ? (
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className={SECTION_TITLE}>{labels.examples}</h2>
                {examplesAction}
              </div>
            ) : (
              <h2 className={cn("mb-2", SECTION_TITLE)}>{labels.examples}</h2>
            )}
            {sense.sentences.length === 0 ? (
              // Un radical no se usa en frases: sus ejemplos van en el matiz.
              sense.category === "radical" ? null : (
                <section className="rounded-xl border border-dashed border-border bg-background/60 px-5 py-4">
                  <p className="text-[clamp(1.125rem,1.8vw,1.5rem)] font-medium">
                    {labels.inventTitle} <span lang="zh-Hans" className="font-hanzi text-keyword-text">{word.hanzi}</span>
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">{labels.inventHint}</p>
                </section>
              )
            ) : (
              (() => {
                const row = (sent: (typeof sense.sentences)[number], i: number) => (
                  <SentenceRow
                    key={`${word.hanzi}-${senseIndex}-${i}-${sentenceMode}`}
                    mode={sentenceMode}
                    sentence={sent}
                    keyword={word.hanzi}
                    meaning={sense.meaning}
                    index={i}
                    // Solo la que el admin marcó con estrella: con la rotación, la
                    // primera de cada clase podría ser cualquiera (2026-10-20).
                    master={Boolean(sent.master)}
                    showPinyin={showPinyin}
                    showTranslations={showTranslations}
                    lang={lang}
                    labels={labels}
                    noteTerms={noteTerms}
                    favorites={favoriteSentences}
                    dense={dense}
                  />
                );
                const list = "overflow-hidden rounded-xl border border-border bg-background/60";
                if (!collapseExamples || sense.sentences.length < 2) return <ol className={list}>{sense.sentences.map(row)}</ol>;
                return (
                  <>
                    <ol className={list}>{row(sense.sentences[0], 0)}</ol>
                    <details className="mt-3 group">
                      <summary className={cn("flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-1 text-sm font-medium text-primary [&::-webkit-details-marker]:hidden", dense && "max-sm:font-normal")}>
                        <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
                        {labels.moreExamples} ({sense.sentences.length - 1})
                      </summary>
                      <ol className={cn(list, "mt-2")}>{sense.sentences.slice(1).map((sent, i) => row(sent, i + 1))}</ol>
                    </details>
                  </>
                );
              })()
            )}
            {explained !== undefined && <div className="mt-3"><ExplainWord key={`${word.hanzi}-${senseIndex}`} order={explained} hanzi={word.hanzi} written={nuance || undefined} /></div>}
          </section>
        </div>

        {/* Columna derecha: detalles y comprensión del grupo, cada uno con su
            título como «Frases en contexto», así las dos columnas empiezan a la
            misma altura. En escritorio se desplaza sola si no cabe. */}
        <aside className="flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-start-2 lg:ml-4 lg:min-h-0 lg:overflow-y-auto">
          {hasDetails && (
            <section aria-label={labels.moreDetails}>
              <h2 className={cn("mb-2", SECTION_TITLE)}>{labels.moreDetails}</h2>
              <div className={cn("overflow-hidden rounded-xl border border-border bg-background/60", dense && "max-sm:rounded-none max-sm:border-x-0 max-sm:bg-transparent")}>
                {nuance && explained === undefined && (
                  <DetailDisclosure dense={dense} label={labels.nuance} open={detail === "nuance"} onToggle={() => setDetail(detail === "nuance" ? null : "nuance")}>
                    {nuance}
                  </DetailDisclosure>
                )}
                {otherSenses.length > 0 && (
                  <DetailDisclosure dense={dense} label={labels.otherUses} open={detail === "uses"} onToggle={() => setDetail(detail === "uses" ? null : "uses")}>
                    <ul className="space-y-2">
                      {otherSenses.map((s, i) => (
                        <li key={i}>
                          {s.meaning[lang]}
                          {s.sentences[0] && (
                            <span lang="zh-Hans" className="font-hanzi text-muted-foreground"> · <Highlighted text={s.sentences[0].zh} keyword={word.hanzi} small /></span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </DetailDisclosure>
                )}
                {word.culturalNote && (
                  <DetailDisclosure dense={dense} label={labels.culturalNote} open={detail === "culture"} onToggle={() => setDetail(detail === "culture" ? null : "culture")}>
                    <div className="flex items-start gap-3">
                      {mascot && <XiaomoMoment event="word.culture" scope={{ cardId: item.senseId ?? `${word.hanzi}:${senseIndex}` }} size={64} collapse className="shrink-0" />}
                      <div className="min-w-0 flex-1"><Highlighted text={word.culturalNote[lang]} keyword={word.hanzi} small noteTerms={noteTerms} lang={lang} labels={labels} /></div>
                    </div>
                  </DetailDisclosure>
                )}
              </div>
            </section>
          )}
          {footer}
        </aside>
      </div>
    </div>
  );
}
