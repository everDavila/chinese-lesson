"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createTranslator, useLocale, useTranslations } from "next-intl";
import { Xiaomo, type XiaomoReducedMotion } from "@/components/mascot";
import {
  EXPERIENCE_EVENTS,
  EXPERIENCE_EVENT_IDS,
  EXPERIENCE_RULES,
  RATING_EVENTS,
  XiaomoExperience,
  loadingPhase,
  type BlockedContext,
  type Decision,
  type ExperienceEventId,
} from "@/components/mascot/experience";
import { StudentGreeting, greetingKey } from "@/components/student/student-greeting";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Sección «Experience» de Xiaomo Lab (pack v0.9). Prueba las reglas de experiencia
// con el componente <Xiaomo> real: los 17 comportamientos, los mensajes es/en/zh, las
// cuatro autovaloraciones, frecuencia y prioridad (con reloj controlado), movimiento
// reducido, animaciones pesadas y contextos sin mascota. No toca ninguna pantalla ni
// guarda nada: la «persistencia por cuenta» es un conjunto en memoria.

type Lang = "es" | "en" | "zh";
type Messages = Record<Lang, Record<string, unknown>>;
type LogEntry = { id: number; at: number; text: string; ok: boolean };

const LANGS: Lang[] = ["es", "en", "zh"];
const RATING_IDS = Object.values(RATING_EVENTS) as ExperienceEventId[];
const GROUPS: { key: string; ids: ExperienceEventId[] }[] = [
  { key: "groupStart", ids: ["welcome.first", "home.return", "practice.start", "practice.hint", "word.culture"] },
  { key: "groupRatings", ids: RATING_IDS },
  { key: "groupResult", ids: ["practice.correct", "practice.incorrect", "practice.complete", "achievement.milestone"] },
  { key: "groupStates", ids: ["empty.student", "empty.teacher", "loading.long", "error.recoverable"] },
];
const REASON_KEY = { "blocked-context": "reasonBlocked", role: "reasonRole", frequency: "reasonFrequency", "lower-priority": "reasonLower", "missing-scope": "reasonScope", "not-objective": "reasonObjective" } as const;
const NOTE_KEY = { "reduced-motion": "noteReduced", cooldown: "noteCooldown", "heavy-not-allowed": "noteHeavy", "save-data": "noteSave", repeat: "noteRepeat" } as const;

class ManualClock {
  now = 0;
  advance(ms: number) {
    this.now += ms;
    return this.now;
  }
}

const field = "h-9 rounded-md border border-input bg-background px-2 text-sm";
const card = "rounded-xl border border-border bg-card p-4";

export function XiaomoExperienceLab({ messages }: { messages: Messages }) {
  const t = useTranslations("Lab.items.xiaomo.exp");
  const tr = useTranslations("Ratings");
  const locale = useLocale();
  const [lang, setLang] = useState<Lang>(LANGS.includes(locale as Lang) ? (locale as Lang) : "es");
  const [pinyin, setPinyin] = useState(true);
  const [role, setRole] = useState<"student" | "teacher">("student");
  const [motion, setMotion] = useState<XiaomoReducedMotion>("system");
  const [blocked, setBlocked] = useState<BlockedContext>("none");
  const [saveData, setSaveData] = useState(false);
  const [objective, setObjective] = useState(true);
  const [achConfirmed, setAchConfirmed] = useState(false);
  const [persist, setPersist] = useState(true);
  const [ids, setIds] = useState({ card: 1, practice: 1, achievement: 1 });
  const [now, setNow] = useState(0);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [replay, setReplay] = useState(0);
  const [settled, setSettled] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [elapsed, setElapsed] = useState<number | null>(null);
  const [visit, setVisit] = useState({ user: "lab-a", n: 0 });
  const [log, setLog] = useState<LogEntry[]>([]);

  const accountStore = useRef(new Set<string>());
  // El reloj es nuestro (controlado con botones), no el del navegador: así cooldown y frecuencia se prueban sin esperar.
  const [{ clock, engine }] = useState(() => {
    const c = new ManualClock();
    return { clock: c, engine: new XiaomoExperience({ now: () => c.now }) };
  });
  const logId = useRef(0);

  // «Según el sistema» necesita saber la preferencia real para decidir en el motor.
  const [systemReduced, setSystemReduced] = useState(true);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setSystemReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const reduced = motion === "reduce" ? true : motion === "no-preference" ? false : systemReduced;

  useEffect(() => {
    engine.setPersistence(persist ? { has: (k) => accountStore.current.has(k), add: (k) => void accountStore.current.add(k) } : undefined);
  }, [engine, persist]);

  // Pestaña oculta: se congela el movimiento; al volver continúa sin repetirse.
  useEffect(() => {
    const update = () => setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  const translators = useMemo(
    () => Object.fromEntries(LANGS.map((l) => [l, createTranslator({ locale: l, messages: messages[l], namespace: "XiaomoExperience" })])) as Record<Lang, (key: string) => string>,
    [messages],
  );
  const text = (key: string) => translators[lang](key);
  const phrase = useMemo(() => createTranslator({ locale: "zh", messages: messages.zh, namespace: "XiaomoPhrase" }) as unknown as (key: string) => string, [messages]);
  const zhAttr = (l: Lang) => (l === "zh" ? "zh-Hans" : l);

  const push = (e: Omit<LogEntry, "id" | "at">) => setLog((l) => [{ id: ++logId.current, at: clock.now, ...e }, ...l].slice(0, 12));
  const describe = (d: Decision) =>
    d.show
      ? [`${d.event} → ${d.animation}`, ...d.notes.map((n) => t(NOTE_KEY[n])), d.replaces ? t("replaces", { event: d.replaces }) : "", d.degraded ? t("degraded") : ""].filter(Boolean).join(" · ")
      : `${d.event} ✕ ${t(REASON_KEY[d.reason])}`;

  const request = (id: ExperienceEventId) => {
    const d = engine.request(id, {
      role,
      reducedMotion: reduced,
      saveData,
      objectiveResult: objective,
      blocked,
      cardId: `card-${ids.card}`,
      practiceId: `practice-${ids.practice}`,
      achievementId: `achievement-${ids.achievement}`,
      achievementConfirmed: achConfirmed,
    });
    push({ text: describe(d), ok: d.show });
    if (d.show) {
      setDecision(d);
      setSettled(false);
      if (d.animation !== "none") setReplay((r) => r + 1);
    }
  };
  const dismiss = () => { engine.dismiss(); setDecision(null); setElapsed(null); };
  const tick = (ms: number) => setNow(clock.advance(ms));
  const newSession = () => { engine.newSession(); dismiss(); push({ text: t("newSession"), ok: true }); };
  const bump = (k: keyof typeof ids) => setIds((v) => ({ ...v, [k]: v[k] + 1 }));

  const setLoading = (ms: number) => {
    setElapsed(ms);
    const phase = loadingPhase(ms);
    if (phase === "hidden") { engine.dismiss(); setDecision(null); push({ text: `loading.long ✕ ${t("phaseHidden")}`, ok: false }); return; }
    if (decision?.show && decision.event === "loading.long") { setSettled(phase === "static"); return; }
    request("loading.long");
    setSettled(phase === "static");
  };

  const shown = decision?.show ? decision : null;
  const animation = shown ? (settled ? "none" : shown.animation) : "none";

  return (
    <section aria-labelledby="xiaomo-exp" className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <h2 id="xiaomo-exp" className="text-2xl font-semibold">{t("title")}</h2>
        <p className="max-w-2xl text-sm text-muted-foreground">{t("hint")}</p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <div className={cn(card, "flex flex-col gap-3")} role="group" aria-label={t("context")}>
          <label className="flex flex-col gap-1 text-sm">{t("lang")}
            <select className={field} value={lang} onChange={(e) => setLang(e.target.value as Lang)} data-control="lang">
              <option value="es">Español</option><option value="en">English</option><option value="zh">中文</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={pinyin} onChange={(e) => setPinyin(e.target.checked)} /> {t("pinyin")}</label>
          <label className="flex flex-col gap-1 text-sm">{t("role")}
            <select className={field} value={role} onChange={(e) => setRole(e.target.value as "student" | "teacher")} data-control="role">
              <option value="student">{t("roleStudent")}</option><option value="teacher">{t("roleTeacher")}</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">{t("reduced")}
            <select className={field} value={motion} onChange={(e) => setMotion(e.target.value as XiaomoReducedMotion)} data-control="motion">
              <option value="system">{t("reducedSystem")}</option><option value="reduce">{t("reducedReduce")}</option><option value="no-preference">{t("reducedNo")}</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">{t("context")}
            <select className={field} value={blocked} onChange={(e) => setBlocked(e.target.value as BlockedContext)} data-control="blocked">
              <option value="none">{t("ctxNone")}</option><option value="presentation">{t("ctxPresentation")}</option>
              <option value="audio">{t("ctxAudio")}</option><option value="strokes">{t("ctxStrokes")}</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={objective} onChange={(e) => setObjective(e.target.checked)} data-control="objective" /> {t("objective")}</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={saveData} onChange={(e) => setSaveData(e.target.checked)} data-control="saveData" /> {t("saveData")}</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={achConfirmed} onChange={(e) => setAchConfirmed(e.target.checked)} data-control="achConfirmed" /> {t("achConfirmed")}</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={persist} onChange={(e) => setPersist(e.target.checked)} data-control="persist" /> {t("accountStore")}</label>
          <div className="flex flex-col gap-2 border-t border-border pt-3 text-sm">
            <span className="font-medium">{t("ids")}: <span className="tabular-nums text-muted-foreground" data-ids>card-{ids.card} · practice-{ids.practice} · achievement-{ids.achievement}</span></span>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => bump("card")}>{t("newCard")}</Button>
              <Button size="sm" variant="outline" onClick={() => bump("practice")}>{t("newPractice")}</Button>
              <Button size="sm" variant="outline" onClick={() => bump("achievement")}>{t("newAchievement")}</Button>
              <Button size="sm" variant="outline" onClick={newSession}>{t("newSession")}</Button>
            </div>
          </div>
          <div className="flex flex-col gap-2 border-t border-border pt-3 text-sm">
            <span className="font-medium">{t("clock")}: <span className="tabular-nums text-muted-foreground" data-clock>{t("clockValue", { s: now / 1000 })}</span></span>
            <div className="flex flex-wrap gap-2">
              {[1000, 5000, 15000].map((ms) => <Button key={ms} size="sm" variant="outline" data-tick={ms} onClick={() => tick(ms)}>{t("clockPlus", { s: ms / 1000 })}</Button>)}
            </div>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <div className={cn(card, "flex min-h-96 flex-col items-center justify-center gap-3 text-center")}
            data-xiaomo-experience={shown ? "shown" : "empty"} data-event={shown?.event} data-animation={animation} data-heavy={shown?.allowHeavy ? "true" : "false"}>
            {shown ? (
              <>
                <Xiaomo expression={shown.expression} animation={animation} size={shown.size} allowHeavy={shown.allowHeavy} reducedMotion={motion}
                  replayKey={replay} paused={tabHidden} maxDuration={shown.motionMaxMs || undefined} eager />
                <p role="status" className="max-w-md text-base" lang={zhAttr(lang)} data-message>{text(shown.messageKey)}</p>
                <div className="flex flex-col items-center gap-0.5" data-phrase>
                  <span lang="zh-Hans" className="font-hanzi text-3xl">{phrase(`${EXPERIENCE_EVENTS[shown.event].messageKey}.hanzi`)}</span>
                  {pinyin && <span className="text-sm text-muted-foreground">{phrase(`${EXPERIENCE_EVENTS[shown.event].messageKey}.pinyin`)}</span>}
                </div>
                <Button size="sm" variant="ghost" onClick={dismiss}>{t("dismiss")}</Button>
              </>
            ) : (
              <p className="text-sm text-muted-foreground" data-empty>{log[0] && !log[0].ok ? log[0].text : t("stageEmpty")}</p>
            )}
          </div>

          <div className={card}>
            <h3 className="mb-3 font-medium">{t("events")}</h3>
            <div className="flex flex-col gap-4">
              {GROUPS.map((g) => (
                <div key={g.key} role="group" aria-label={t(g.key)} className="flex flex-col gap-2">
                  <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{t(g.key)}</span>
                  {g.key === "groupRatings" && <p className="text-xs text-muted-foreground" data-rating-note>{t("ratingNote")}</p>}
                  <div className="flex flex-wrap gap-2">
                    {g.ids.map((id, i) => (
                      <Button key={id} size="sm" variant="outline" data-event={id} onClick={() => request(id)}>
                        {g.key === "groupRatings" ? tr((["unknown", "hard", "good", "easy"] as const)[i]) : id}
                      </Button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className={card}>
            <h3 className="mb-3 font-medium">{t("loading")}{elapsed !== null && <span className="ml-2 text-sm font-normal text-muted-foreground" data-loading-phase>{t("loadingElapsed", { ms: elapsed })} · {t(`phase${loadingPhase(elapsed)[0].toUpperCase()}${loadingPhase(elapsed).slice(1)}` as "phaseHidden")}</span>}</h3>
            <div className="flex flex-wrap gap-2">
              {[EXPERIENCE_RULES.loadingDelayMs - 300, EXPERIENCE_RULES.loadingDelayMs + 100, EXPERIENCE_RULES.loadingDelayMs + EXPERIENCE_RULES.loadingMotionMaxMs + 200].map((ms) => (
                <Button key={ms} size="sm" variant="outline" data-load={ms} onClick={() => setLoading(ms)}>{ms} ms</Button>
              ))}
            </div>
          </div>

          <div className={card}>
            <h3 className="mb-3 font-medium">{t("log")}</h3>
            {log.length === 0 ? <p className="text-sm text-muted-foreground">{t("logEmpty")}</p> : (
              <ol className="flex flex-col gap-1 text-sm" data-log>
                {log.map((e) => (
                  <li key={e.id} className={cn("flex gap-2", !e.ok && "text-muted-foreground")}>
                    <span className="w-12 shrink-0 tabular-nums text-muted-foreground">{e.at / 1000} s</span><span>{e.text}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>

      <div className={cn(card, "flex flex-col gap-3")} role="group" aria-label={t("greeting")} data-greeting-lab>
        <h3 className="font-medium">{t("greeting")}</h3>
        <p className="text-sm text-muted-foreground">{t("greetingHint")}</p>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm">{t("greetingUser")}
            <select className={field} value={visit.user} onChange={(e) => setVisit((v) => ({ user: e.target.value, n: v.n + 1 }))} data-control="greeting-user">
              <option value="lab-a">A</option><option value="lab-b">B</option>
            </select>
          </label>
          <Button size="sm" variant="outline" data-greeting-enter onClick={() => setVisit((v) => ({ ...v, n: v.n + 1 }))}>{t("greetingEnter")}</Button>
          <Button size="sm" variant="outline" data-greeting-clear onClick={() => { try { ["lab-a", "lab-b"].forEach((u) => localStorage.removeItem(greetingKey(u))); } catch {} setVisit((v) => ({ ...v, n: v.n + 1 })); }}>{t("greetingClear")}</Button>
        </div>
        <div className="min-h-24" key={`${visit.user}:${visit.n}`}><StudentGreeting userId={visit.user} /></div>
      </div>

      <div className={card}>
        <h3 className="mb-3 font-medium">{t("messages")} · {lang}</h3>
        <ul className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2" data-messages>
          {EXPERIENCE_EVENT_IDS.map((id) => (
            <li key={id} className="flex flex-col">
              <span className="text-xs text-muted-foreground">{id}</span>
              <span lang={zhAttr(lang)}>{text(EXPERIENCE_EVENTS[id].messageKey)}</span>
            </li>
          ))}
        </ul>
      </div>

      {shown && (
        <details className={card}>
          <summary className="cursor-pointer font-medium">{t("contract")}: {shown.event}</summary>
          <pre className="mt-3 overflow-x-auto text-xs">{JSON.stringify(EXPERIENCE_EVENTS[shown.event], null, 2)}</pre>
        </details>
      )}
    </section>
  );
}
