"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type ChangeEvent,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Check, LockKeyhole } from "lucide-react";
import { useTranslations } from "next-intl";
import { castVoteAction, studentStateAction, type StudentState } from "@/actions/vote";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ClassWrite } from "@/components/vote/class-write";
import { PandaCodeMascot } from "@/components/vote/panda-code-mascot";
import { Link, useRouter } from "@/i18n/navigation";
import { CONNECTION_WARNING_AFTER, nextConnectionFailures } from "@/lib/polling";
import { cn } from "@/lib/utils";

// Página del alumno (mobile-first: vota desde el celular que usa para Zoom).
// Pregunta cada 2,5 s si la profesora abrió una palabra; si hay una, cuatro
// botones grandes. Votar otra vez cambia el voto.

const POLL_MS = 2500;
const CODE_LENGTH = 6;
const SUCCESS_REACTION_MS = 950;
const EMOJI = ["😕", "😣", "🙂", "😎"];
// La palabra es la protagonista: crece según cuántos caracteres tenga y nunca pasa
// del ancho (92cqi repartido entre los caracteres), para no partirse en dos líneas.
const HANZI_SIZE = [
  "text-[min(clamp(7.5rem,min(38vw,30vh),18rem),92cqi)]",
  "text-[min(clamp(6rem,min(30vw,26vh),15rem),46cqi)]",
  "text-[min(clamp(4.75rem,min(22vw,22vh),11rem),30.6cqi)]",
  "text-[min(clamp(3.5rem,min(16vw,18vh),8rem),23cqi)]",
];
const hanziSize = (hanzi: string) => HANZI_SIZE[Math.min(Array.from(hanzi).length, 4) - 1] ?? HANZI_SIZE[3];
const ACTIVE = [
  "border-rating-1 bg-rating-1/30",
  "border-rating-2 bg-rating-2/30",
  "border-rating-3 bg-rating-3/30",
  "border-rating-4 bg-rating-4/30",
];

export function StudentVote({ code }: { code: string }) {
  const t = useTranslations("Vote");
  const [state, setState] = useState<StudentState | null>(null);
  // Voto elegido por ronda: al abrirse otra palabra, se empieza de cero.
  const [chosen, setChosen] = useState<Record<string, number>>({});
  const [error, setError] = useState(false);
  const [connectionFailures, setConnectionFailures] = useState(0);
  const polling = useRef(false);
  const [pending, startTransition] = useTransition();

  const poll = useCallback(async () => {
    if (polling.current) return;
    polling.current = true;
    try {
      setState(await studentStateAction(code));
      setConnectionFailures((failures) => nextConnectionFailures(failures, true));
    } catch {
      setConnectionFailures((failures) => nextConnectionFailures(failures, false));
    } finally {
      polling.current = false;
    }
  }, [code]);
  useEffect(() => {
    const first = window.setTimeout(() => void poll(), 0);
    const id = window.setInterval(() => void poll(), POLL_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [poll]);

  const vote = (evaluation: string, rating: number) =>
    startTransition(async () => {
      try {
        const ok = await castVoteAction(code, evaluation, rating);
        setError(!ok);
        if (ok) setChosen((c) => ({ ...c, [evaluation]: rating }));
        else void poll(); // probablemente se cerró la votación
      } catch {
        setError(true);
      }
    });

  const ratings = t.raw("ratings") as string[];
  // Escritura en clase: la ronda abierta es de escribir (necesita más ancho y no es anónima).
  const writing = state?.status === "open" && state.kind === "write";
  const voting = state?.status === "open" && !writing;

  return (
    <main className={cn("mx-auto flex w-full flex-1 flex-col px-4", voting ? "gap-3 py-3" : "gap-6 py-6", writing ? "max-w-3xl" : "max-w-md")}>
      <header className="flex items-center justify-between">
        <span lang="zh-Hans" className="font-hanzi text-2xl">认识</span>
        <div className="flex items-center gap-3">
          <span className="font-mono text-sm tracking-widest text-muted-foreground">{code}</span>
          <LanguageSwitcher />
        </div>
      </header>

      {connectionFailures >= CONNECTION_WARNING_AFTER && (
        <p role="status" className="text-center text-sm text-destructive">
          {t("reconnecting")}
        </p>
      )}

      {state === null ? (
        <p className="text-muted-foreground" aria-busy>
          …
        </p>
      ) : state.status === "invalid" ? (
        <div className="flex flex-col gap-4">
          <p role="alert" className="text-lg">
            {t("invalid")}
          </p>
          <Link href="/live" className="self-start underline underline-offset-4">
            {t("tryAnother")}
          </Link>
        </div>
      ) : state.status === "waiting" ? (
        <p className="py-16 text-center text-lg text-muted-foreground" aria-live="polite">
          {t("waiting")}
        </p>
      ) : state.kind === "write" && state.config ? (
        <ClassWrite code={code} round={{ evaluation: state.evaluation, hanzi: state.hanzi, pinyin: state.pinyin, config: state.config }} />
      ) : (
        <section className="flex min-h-0 flex-1 flex-col gap-3" aria-live="polite">
          <div className="flex min-h-36 flex-1 flex-col items-center justify-center gap-1 @container">
            <p lang="zh-Hans" className={cn("font-hanzi leading-none whitespace-nowrap", hanziSize(state.hanzi))}>{state.hanzi}</p>
            <p lang="zh-Latn" className="text-[22px] text-muted-foreground">{state.pinyin}</p>
          </div>
          <div className="text-center">
            <h1 className="text-lg font-semibold text-balance">{t("question")}</h1>
            <p className="mt-1 inline-flex items-center gap-1.5 text-[13px] text-muted-foreground">
              <LockKeyhole className="size-3.5" aria-hidden />
              {t("anonymous")}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label={t("question")}>
            {ratings.map((label, i) => {
              const active = chosen[state.evaluation] === i + 1;
              return (
                <button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={pending}
                  onClick={() => vote(state.evaluation, i + 1)}
                  className={cn(
                    "relative flex min-h-21 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-border bg-card text-[17px] transition-colors disabled:cursor-wait",
                    active && ACTIVE[i],
                    active && "font-semibold",
                  )}
                >
                  {active && (
                    <span className="absolute top-2 right-2 flex size-[22px] items-center justify-center rounded-full bg-foreground text-card">
                      <Check className="size-3.5" strokeWidth={3} aria-hidden />
                    </span>
                  )}
                  <span className="text-[28px] leading-none" aria-hidden>
                    {EMOJI[i]}
                  </span>
                  {label}
                </button>
              );
            })}
          </div>
          {/* La línea de estado siempre ocupa su lugar: nada salta al votar. */}
          <div className="flex min-h-11 flex-col items-center justify-center text-center text-sm leading-snug text-muted-foreground">
            {error ? (
              <p role="alert" className="text-destructive">
                {t("error")}
              </p>
            ) : pending ? (
              <p>{t("saving")}</p>
            ) : chosen[state.evaluation] ? (
              <>
                <p className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                  <Check className="size-4" strokeWidth={2.5} aria-hidden />
                  {t("saved")}
                </p>
                <p>{t("savedHint")}</p>
              </>
            ) : (
              <p>{t("selectOne")}</p>
            )}
          </div>
        </section>
      )}

      {/* En la ronda de votar el aviso va bajo la pregunta; aquí, mientras espera. */}
      {!writing && !voting && <p className="mt-auto text-center text-xs text-muted-foreground">{t("anonymous")}</p>}
    </main>
  );
}

/** Formulario para escribir el código a mano (/v). */
export function CodeForm() {
  const t = useTranslations("Vote");
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingSelectionRef = useRef<{ start: number; end: number } | null>(null);
  const [code, setCode] = useState("");
  const [focused, setFocused] = useState(false);
  const [caretIndex, setCaretIndex] = useState(0);
  const [codeError, setCodeError] = useState<"invalid" | "network" | null>(null);
  const [mascotReaction, setMascotReaction] = useState<"idle" | "confused" | "success">("idle");
  const [reactionKey, setReactionKey] = useState(0);
  const [checking, startChecking] = useTransition();
  const activeCodeIndex = focused ? Math.min(caretIndex, CODE_LENGTH - 1) : null;

  useLayoutEffect(() => {
    const pendingSelection = pendingSelectionRef.current;
    const input = inputRef.current;
    if (!pendingSelection || !input || document.activeElement !== input) return;

    pendingSelectionRef.current = null;
    input.setSelectionRange(pendingSelection.start, pendingSelection.end);
  }, [code]);

  const handleCodePointerDown = (event: ReactPointerEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const bounds = input.getBoundingClientRect();
    const tappedIndex = Math.max(
      0,
      Math.min(CODE_LENGTH - 1, Math.floor(((event.clientX - bounds.left) / bounds.width) * CODE_LENGTH)),
    );
    const selectionStart = Math.min(tappedIndex, code.length);
    const selectionEnd = selectionStart < code.length ? selectionStart + 1 : selectionStart;

    // Cada casilla se comporta como un carácter seleccionable aunque debajo
    // haya un único input (necesario para pegar y para el autocompletado móvil).
    event.preventDefault();
    input.focus();
    input.setSelectionRange(selectionStart, selectionEnd);
    setCaretIndex(selectionStart);
  };

  const handleCodeChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextCode = event.currentTarget.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LENGTH);
    const selectionStart = Math.min(event.currentTarget.selectionStart ?? nextCode.length, nextCode.length);

    // React vuelve a escribir el valor del input controlado y algunos
    // navegadores mandan su selección al final. Si todavía hay otro carácter,
    // lo dejamos seleccionado para poder corregir varias casillas seguidas.
    pendingSelectionRef.current = {
      start: selectionStart,
      end: selectionStart < nextCode.length ? selectionStart + 1 : selectionStart,
    };
    setCode(nextCode);
    setCaretIndex(selectionStart);
    setCodeError(null);
    setMascotReaction("idle");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = code.trim().toUpperCase();
    if (clean.length !== CODE_LENGTH || checking) return;

    startChecking(async () => {
      try {
        const state = await studentStateAction(clean);
        if (state.status !== "invalid") {
          setMascotReaction("success");
          setReactionKey((current) => current + 1);
          await new Promise((resolve) => window.setTimeout(resolve, SUCCESS_REACTION_MS));
          router.push(`/live/${encodeURIComponent(clean)}`);
          return;
        }
        setCodeError("invalid");
        setMascotReaction("confused");
      } catch {
        setCodeError("network");
        setMascotReaction("confused");
      }
      setReactionKey((current) => current + 1);
      inputRef.current?.focus();
    });
  };

  return (
    <main className="mx-auto flex w-full flex-1 max-w-md flex-col gap-4 px-4 py-6 sm:py-10">
      <header className="flex items-center justify-between">
        <span lang="zh-Hans" className="font-hanzi text-2xl">认识</span>
        <LanguageSwitcher />
      </header>
      <section className="space-y-1 text-center">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <p className="text-muted-foreground">{t("enterCode")}</p>
      </section>
      <form
        className="flex flex-col gap-2"
        onSubmit={handleSubmit}
        aria-busy={checking}
      >
        <PandaCodeMascot key={reactionKey} activeIndex={activeCodeIndex} reaction={mascotReaction} />
        {/* Seis casillas para que se vea si falta una letra. Por debajo es un
            solo campo (pegar, teclado del celular y lector de pantalla
            funcionan igual); las casillas solo lo dibujan. */}
        <label className="flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">{t("codeLabel")}</span>
          <span className="relative grid grid-cols-6 gap-2">
            {Array.from({ length: CODE_LENGTH }, (_, i) => (
              <span
                key={i}
                aria-hidden
                className={cn(
                  "flex h-14 items-center justify-center rounded-xl border-2 border-input bg-background font-mono text-3xl",
                  codeError && "border-destructive",
                  focused &&
                    i === activeCodeIndex &&
                    (codeError ? "border-destructive ring-1 ring-destructive" : "border-foreground"),
                )}
              >
                {code[i] ?? ""}
              </span>
            ))}
            <input
              ref={inputRef}
              value={code}
              onChange={handleCodeChange}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onPointerDown={handleCodePointerDown}
              onSelect={(event) => setCaretIndex(event.currentTarget.selectionStart ?? code.length)}
              aria-invalid={codeError !== null}
              aria-describedby={codeError ? "code-error" : undefined}
              autoCapitalize="characters"
              autoComplete="one-time-code"
              spellCheck={false}
              maxLength={CODE_LENGTH}
              className="absolute inset-0 w-full cursor-text rounded-xl bg-transparent text-transparent caret-transparent selection:bg-transparent"
            />
          </span>
        </label>
        {codeError ? (
          <p id="code-error" role="alert" className="text-sm text-destructive">
            {t(codeError === "invalid" ? "invalid" : "checkError")}
          </p>
        ) : null}
        <button
          type="submit"
          className="h-12 rounded-xl bg-primary text-lg text-primary-foreground disabled:opacity-50"
          disabled={code.length < CODE_LENGTH || checking}
        >
          {checking ? t("checking") : t("go")}
        </button>
      </form>
    </main>
  );
}
