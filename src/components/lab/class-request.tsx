"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { requestClass } from "@/actions/class-request";
import { startClass, startTopicClass } from "@/actions/class-today";
import { StartLevelPicker } from "@/components/lab/class-today";
import { Button } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import type { ClassSettings } from "@/lib/class-data";
import { CLASS_MINUTES, type ClassMinutes } from "@/lib/class-plan";
import { cleanRequest, glosses, REQUEST_MAX, searchTopics, usefulFirst, type ClassChoice, type TopicCard } from "@/lib/class-request";
import { noteHomeChange } from "@/lib/home-freshness";
import { noteOutdated } from "@/lib/new-version";
import { cn } from "@/lib/utils";
import "./class-request.css";

// «Pide tu clase» (prototipo: design/clase-a-pedido/prototipo.html). Una hoja para escribir qué necesita, la clase que
// sale de ahí y la lista de temas por si prefiere elegir. La IA solo elige el tema: el motivo y las palabras salen de
// los significados de Renshi.

type View = "ask" | "reading" | "topic" | "today" | "listening" | "unclear" | "topics";
type Picked = { topic: TopicCard; words: string[]; missing: string | null; next: TopicCard | null };

const IDEAS = ["El viernes ceno con los padres de mi amiga y no sé qué decir", "Me siento mal y tengo que ir al médico", "Me cuesta entender cuando hablan", "No sé qué estudiar"];
const FOCUS = "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring";
const LINK = cn("inline-flex min-h-12 items-center rounded-md text-left text-[15px] font-medium underline underline-offset-4 hover:text-primary", FOCUS);
const TITLE = "font-display text-[32px] leading-[1.12] font-semibold text-balance outline-none lg:text-[40px]";

export function ClassRequest({ settings, topics, limits, openLeft }: { settings: ClassSettings; topics: TopicCard[]; limits: Record<ClassMinutes, number> | null; /** Minutos que quedan de una clase a medias. */ openLeft: number | null }) {
  const router = useRouter();
  const [view, setView] = useState<View>("ask");
  const [text, setText] = useState("");
  /** Lo que pidió, tal como se mandó. Vacío si eligió el tema de la lista. */
  const [asked, setAsked] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  /** La búsqueda falló: la lista de temas lo dice y deja reintentar. */
  const [down, setDown] = useState(false);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [minutes, setMinutes] = useState<ClassMinutes>(settings.minutes);
  const [starting, setStarting] = useState(false);
  const [startFailed, setStartFailed] = useState(false);
  const [left, setLeft] = useState(openLeft);
  /** Se le preguntó qué hacer con la clase a medias. */
  const [conflict, setConflict] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  // Una respuesta que llega tarde no pisa a la pantalla de ahora.
  const turn = useRef(0);
  // Next guarda esta pantalla al salir y la vuelve a mostrar con su estado: el botón no puede quedarse «Preparando».
  useEffect(() => () => setStarting(false), []);
  useEffect(() => {
    if (first.current) return void (first.current = false);
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [view, picked]);

  if (!settings.startLevel || !limits) return <StartLevelPicker current={null} busy={false} onPicked={() => router.refresh()} />;
  const level = settings.startLevel;

  const go = (to: View) => {
    turn.current++;
    setProblem(null);
    setStartFailed(false);
    setConflict(false);
    setView(to);
  };
  const show = (choice: ClassChoice) => {
    if (choice.kind !== "topic") return go(choice.kind);
    const byId = (id: number | null) => topics.find((t) => t.id === id) ?? null;
    const topic = byId(choice.topic);
    if (!topic) return go("unclear");
    setPicked({ topic, words: choice.words, missing: choice.missing, next: byId(choice.next) });
    go("topic");
  };
  const ask = async (input: string) => {
    const request = cleanRequest(input);
    if (!request) return setProblem(input.trim() ? "No escribas correos, enlaces ni teléfonos: solo qué quieres aprender." : "Escribe qué necesitas aprender.");
    setText(request);
    setAsked(request);
    setDown(false);
    go("reading");
    const mine = turn.current;
    const result = await requestClass(request).catch((e) => (noteOutdated(e), { kind: "unavailable" as const }));
    if (turn.current !== mine) return;
    if (result.kind === "choice") return show(result.choice);
    if (result.kind === "signin") return router.push("/login");
    if (result.kind === "invalid") return go("unclear");
    setDown(true);
    go("topics");
  };
  const choose = (topic: TopicCard, fromList = true) => {
    if (fromList && !down) setAsked("");
    setPicked({ topic, words: [], missing: null, next: null });
    go("topic");
  };
  const enter = () => {
    noteHomeChange();
    router.push("/estudiante/clase");
  };
  const startTopic = async (replace = false) => {
    if (!picked) return;
    if (left !== null && !replace) return setConflict(true);
    setStarting(true);
    setStartFailed(false);
    const r = await startTopicClass(minutes, picked.topic.id, picked.words, replace).catch((e) => (noteOutdated(e), { kind: "failed" as const }));
    if (r.kind === "started") return enter();
    setStarting(false);
    if (r.kind === "failed") return setStartFailed(true);
    setLeft(r.left);
    setConflict(true);
  };
  const startToday = async () => {
    setStarting(true);
    setStartFailed(false);
    const cls = await startClass(minutes).catch((e) => (noteOutdated(e), null));
    if (cls) return enter();
    setStarting(false);
    setStartFailed(true);
  };

  const mine = asked && (
    <div className="flex items-baseline gap-4 border-b border-(--grid-line)/70 pb-3">
      <p className="min-w-0 flex-1 font-display text-[17px] leading-snug wrap-anywhere text-muted-foreground italic">«{asked}»</p>
      <button type="button" className={LINK} onClick={() => go("ask")}>Cambiar</button>
    </div>
  );
  const length = (
    <fieldset disabled={starting}>
      <legend className="mb-2 text-sm text-muted-foreground">¿Cuánto tiempo tienes?</legend>
      <div className="grid grid-cols-3 gap-2">
        {CLASS_MINUTES.map((m) => (
          <label key={m} className={cn("flex min-h-12 cursor-pointer items-center justify-center rounded-xl border-2 font-medium transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring", m === minutes ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-muted")}>
            <input type="radio" name="minutos" className="sr-only" checked={m === minutes} onChange={() => setMinutes(m)} />
            {m} min
          </label>
        ))}
      </div>
    </fieldset>
  );
  const failedNote = startFailed && <p role="alert" className="mt-4 text-destructive">No pude empezar la clase. Revisa tu conexión e inténtalo otra vez.</p>;
  const other = <Button size="lg" variant="outline" className="h-12 px-5 text-base" disabled={starting} onClick={() => go("topics")}>{view === "topic" ? "Otro tema" : "Ver temas"}</Button>;
  const main = (label: string, onClick?: () => void, disabled = false) => (
    <Button size="lg" type={onClick ? "button" : "submit"} disabled={disabled || starting} onClick={onClick} className="h-12 flex-1 justify-between bg-seal px-5 text-base text-[oklch(0.991_0.01_87)] hover:bg-seal/90 lg:max-w-85">
      {starting ? "Preparando…" : label}
      <ArrowRight className="size-5" aria-hidden />
    </Button>
  );

  if (view === "ask" || view === "unclear") {
    const lost = view === "unclear";
    return (
      <form className="flex flex-1 flex-col" onSubmit={(e) => { e.preventDefault(); void ask(text); }}>
        <Sheet>
          <div className="grid gap-x-14 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <div>
              <h1 ref={heading} tabIndex={-1} className={cn(TITLE, lost && "text-[26px] lg:text-[32px]")}>{lost ? "No entendí qué necesitas" : "¿Qué necesitas aprender?"}</h1>
              {lost && <p className="mt-2">Dime dónde o con quién vas a usar el chino.</p>}
              <textarea
                id="class-request"
                className="ped-hand mt-4"
                rows={3}
                maxLength={REQUEST_MAX}
                value={text}
                aria-label="Qué necesitas aprender"
                aria-describedby="class-request-note"
                aria-invalid={problem !== null || undefined}
                placeholder="Cuéntame para qué lo necesitas, como se lo dirías a un profesor."
                onChange={(e) => { setText(e.target.value); setProblem(null); }}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                  e.preventDefault();
                  void ask(text);
                }}
              />
              {problem && <p role="alert" className="mt-3 text-destructive">{problem}</p>}
              <p id="class-request-note" className="mt-3 text-sm leading-normal text-muted-foreground">Una IA (DeepSeek) lee esto para elegir tu tema. No escribas nombres ni datos personales.</p>
            </div>
            <section aria-labelledby="class-request-ideas" className="pt-6 lg:pt-3">
              <h2 id="class-request-ideas" className="font-display text-[17px] font-semibold">Por ejemplo</h2>
              {IDEAS.slice(0, lost ? 2 : 4).map((idea) => (
                <button key={idea} type="button" className={cn("flex min-h-13 w-full items-center justify-between gap-3 border-b border-border py-2 text-left leading-snug hover:text-primary", FOCUS)} onClick={() => void ask(idea)}>
                  {idea}
                  <ArrowRight className="size-4.5 shrink-0 text-muted-foreground" aria-hidden />
                </button>
              ))}
              {!lost && <button type="button" className={cn(LINK, "mt-2")} onClick={() => { setDown(false); go("topics"); }}>Prefiero ver los {topics.length} temas</button>}
            </section>
          </div>
        </Sheet>
        <Bar>{lost && other}{main(lost ? "Probar otra vez" : "Preparar mi clase", undefined, !text.trim())}</Bar>
      </form>
    );
  }

  if (view === "reading") {
    return (
      <Sheet>
        {mine}
        <p role="status" className="py-14 text-center font-display text-[22px] font-semibold">Buscando tu clase…</p>
      </Sheet>
    );
  }

  if (view === "topics") return <Topics topics={topics} level={level} heading={heading} down={down} asked={mine} onBack={() => go("ask")} onRetry={() => void ask(asked)} onPick={choose} />;

  if (view === "listening") {
    return (
      <Sheet back={() => go("ask")}>
        {mine}
        <h1 ref={heading} tabIndex={-1} className={cn(TITLE, "mt-6")}>Entonces, a entrenar el oído</h1>
        <p className="mt-3 text-[17px]">Para esto no hace falta un tema nuevo: oyes palabras y frases que ya viste.</p>
        <div className="mt-6 grid grid-cols-2 border border-border">
          {[["句", "Frases", "Qué significa lo que oyes", "frases"], ["听", "Escuchar", "Qué palabra sonó", "escuchar"]].map(([hanzi, name, hint, id]) => (
            <Link key={id} href={`/estudiante?ejercicio=${id}`} className={cn("flex flex-col items-center gap-2 px-2 py-5 text-center not-first:border-l not-first:border-border hover:bg-muted", FOCUS)}>
              <span lang="zh-Hans" aria-hidden className="ped-cell">{hanzi}</span>
              <span className="font-semibold">{name}</span>
              <span className="text-sm text-muted-foreground">{hint}</span>
            </Link>
          ))}
        </div>
      </Sheet>
    );
  }

  if (view === "today" || !picked) {
    return (
      <div className="flex flex-1 flex-col">
        <Sheet back={() => go("ask")}>
          {mine}
          <h1 ref={heading} tabIndex={-1} className={cn(TITLE, "mt-6")}>{left === null ? "Empieza por tu clase de hoy" : "Sigue con tu clase de hoy"}</h1>
          <p className="mt-3 mb-6 text-[17px]">{left === null ? "Ya está armada con lo que te toca: no tienes que elegir nada." : `La dejaste a medias. Te quedan unos ${left} minutos.`}</p>
          {left === null && length}
          {failedNote}
        </Sheet>
        <Bar>{other}{main(left === null ? `Empezar · ${minutes} min` : "Seguir la clase", () => void startToday())}</Bar>
      </div>
    );
  }

  const { topic, words, missing, next } = picked;
  const ordered = usefulFirst(topic.words, words);
  const unseen = ordered.filter((w) => !w.seen);
  const fresh = unseen.slice(0, limits[minutes]);
  const seen = topic.words.length - unseen.length;
  const useful = glosses(ordered.filter((w) => words.includes(w.hanzi)), 3);
  return (
    <div className="flex flex-1 flex-col">
      <Sheet back={() => go(asked ? "ask" : "topics")} backLabel={asked ? "Volver" : "Temas"}>
        {mine}
        <div className="mt-6 grid gap-x-14 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
          <div>
            {missing && <p className="mb-4 text-[17px]"><b className="font-semibold">No tengo un tema de «{missing}».</b> Este es el más cercano.</p>}
            <h1 ref={heading} tabIndex={-1} className={TITLE}>{topic.title}</h1>
            {useful.length > 1 && <p className="mt-2.5 text-[17px]">{missing ? "Trae palabras como" : "Para eso te sirven"}: {useful.join(", ")}.</p>}
            <p className="mt-1.5 text-[15px] text-muted-foreground">
              {topic.level > level ? `Es de HSK ${topic.level} y tú vas en HSK ${level}: te va a costar un poco más.` : `HSK ${topic.level}.`}
              {seen > 0 && unseen.length > 0 && ` Ya viste ${seen} de sus ${topic.words.length} palabras.`}
            </p>
          </div>
          <section aria-label="Palabras de la clase" className="pt-5 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:pt-1">
            <h2 className="font-display text-[17px] font-semibold">{fresh.length ? `${fresh.length} ${fresh.length === 1 ? "palabra nueva" : "palabras nuevas"}` : "Ya viste estas palabras: hoy las usas"}</h2>
            <ul className="mt-2.5 border-t border-foreground">
              {(fresh.length ? fresh : ordered).map((w) => (
                <li key={w.senseId} className="grid min-h-14.5 grid-cols-[92px_minmax(0,1fr)] items-center gap-3.5 border-b border-(--grid-line)/60 py-1.5 lg:min-h-16 lg:grid-cols-[124px_minmax(0,1fr)]">
                  <span lang="zh-Hans" className={cn("font-hanzi leading-tight whitespace-nowrap text-hanzi-ink", [...w.hanzi].length > 3 ? "text-[22px] lg:text-[30px]" : "text-[29px] lg:text-[38px]")}>{w.hanzi}</span>
                  <span className="min-w-0">
                    <span lang="zh-Latn" className="block text-sm text-muted-foreground">{w.pinyin}</span>
                    <span className="block leading-snug">{w.meaning}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <div className="pt-6">
            {length}
            {failedNote}
            {next && (
              <section aria-labelledby="class-next" className="pt-6">
                <h2 id="class-next" className="font-display text-[17px] font-semibold">Tu siguiente clase</h2>
                <Row topic={next} hint={`HSK ${next.level} · ${glosses(next.words, 3).join(", ")}`} onPick={() => choose(next, false)} />
              </section>
            )}
          </div>
        </div>
      </Sheet>
      {conflict && left !== null ? (
        <Bar className="flex-col items-stretch lg:flex-col lg:items-end">
          <p role="alert" className="text-pretty"><b className="font-semibold">Tienes una clase a medias</b>, le quedan unos {left} minutos. Si empiezas esta, la otra se cierra: lo que ya hiciste queda guardado.</p>
          <div className="flex w-full gap-2.5 lg:justify-end">
            <Button size="lg" variant="outline" className="h-12 px-4 text-base" disabled={starting} onClick={enter}>Seguir la otra</Button>
            {main("Empezar esta", () => void startTopic(true))}
          </div>
        </Bar>
      ) : (
        <Bar>{other}{main(`Empezar · ${minutes} min`, () => void startTopic())}</Bar>
      )}
    </div>
  );
}

/** La hoja: superficie de papel, a todo lo ancho en el celular. */
function Sheet({ back, backLabel = "Volver", children }: { back?: () => void; backLabel?: string; children: React.ReactNode }) {
  return (
    <main className="flex-1 border-y border-border bg-card">
      <div className={cn("mx-auto w-full max-w-160 px-4 pb-10 lg:max-w-250 lg:px-8", back ? "pt-1" : "pt-6")}>
        {back && <button type="button" onClick={back} className={cn("min-h-12 rounded-md pr-3 font-medium hover:text-primary", FOCUS)}>← {backLabel}</button>}
        {children}
      </div>
    </main>
  );
}

function Bar({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 border-t border-border bg-background pb-[env(safe-area-inset-bottom)]">
      <div className={cn("mx-auto flex w-full max-w-160 gap-2.5 px-4 py-3 lg:max-w-250 lg:justify-end lg:px-8", className)}>{children}</div>
    </div>
  );
}

function Row({ topic, hint, onPick }: { topic: TopicCard; hint: string; onPick: () => void }) {
  return (
    <button type="button" onClick={onPick} className={cn("flex min-h-15 w-full items-center gap-3.5 border-b border-border py-2 text-left hover:text-primary", FOCUS)}>
      <span className="min-w-0 flex-1 leading-snug">
        {topic.title}
        <span className="block text-[13px] text-muted-foreground">{hint}</span>
      </span>
      <span lang="zh-Hans" aria-hidden className="font-hanzi text-[22px] whitespace-nowrap">{topic.words.slice(0, 2).map((w) => w.hanzi).join(" ")}</span>
    </button>
  );
}

function Topics({ topics, level, heading, down, asked, onBack, onRetry, onPick }: { topics: TopicCard[]; level: number; heading: React.Ref<HTMLHeadingElement>; down: boolean; asked: React.ReactNode; onBack: () => void; onRetry: () => void; onPick: (t: TopicCard) => void }) {
  const [find, setFind] = useState("");
  const hits = searchTopics(topics, find);
  return (
    <Sheet back={onBack}>
      {down && asked}
      <h1 ref={heading} tabIndex={-1} className={cn(TITLE, down && "mt-5 text-[26px] lg:text-[32px]")}>{down ? "No pude buscar tu clase" : "Elige un tema"}</h1>
      {down && (
        <div role="alert">
          <p className="mt-2">Intenta otra vez o elige tú el tema: la clase sale igual.</p>
          <button type="button" className={LINK} onClick={onRetry}>Intentar otra vez</button>
        </div>
      )}
      <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Busca: médico, trabajo, 买…" aria-label="Buscar un tema" className={cn("mt-4 min-h-12 w-full rounded-xl border border-input bg-background px-3.5 text-base", FOCUS)} />
      {hits.length === 0 && <p className="py-7">No hay temas con «{find.trim()}». Prueba con otra palabra.</p>}
      {/* Su nivel primero: es donde casi siempre conviene elegir. */}
      {[level, ...[1, 2, 3].filter((n) => n !== level)].map((n) => {
        const group = hits.filter((t) => t.level === n);
        return group.length > 0 && (
          <section key={n} aria-labelledby={`temas-hsk-${n}`} className="pt-5">
            <h2 id={`temas-hsk-${n}`} className="border-b border-foreground pb-2 font-display text-lg font-semibold">HSK {n}{n === level && ", tu nivel"}</h2>
            <div className="grid gap-x-12 lg:grid-cols-2">
              {group.map((t) => <Row key={t.id} topic={t} hint={glosses(t.words, 3).join(", ")} onPick={() => onPick(t)} />)}
            </div>
          </section>
        );
      })}
    </Sheet>
  );
}
