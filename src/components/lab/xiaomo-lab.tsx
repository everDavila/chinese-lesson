"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { Check, Copy, Pause, Play, RotateCcw } from "lucide-react";
import { Xiaomo, type XiaomoAnimation, type XiaomoExpression } from "@/components/mascot";
import { xiaomoConfig } from "@/components/mascot/xiaomo.config";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Banco de pruebas del componente <Xiaomo> (pack v0.8). Solo usa el componente
// y los tokens de Renshi; no toca ninguna pantalla. El tema se cambia con
// next-themes (el de verdad), así se prueba la integración real.

type Meta = { label?: string; durationMs: number; iterations: number | string; bytes?: number; usage?: string; cssFallback?: string | null };

const EXPRESSIONS = Object.keys(xiaomoConfig.assets) as XiaomoExpression[];
const CSS_ANIMATIONS = Object.entries(xiaomoConfig.css) as [XiaomoAnimation, Meta & { expression: string }][];
const FRAME_ANIMATIONS = Object.entries(xiaomoConfig.frames) as [XiaomoAnimation, Meta][];
const SIZES = [16, 24, 32, 48, 64, 96, 128, 192, 256, 512];
// Los WebP animados llevan una pose fija (lo dice DEVELOPER.md). El «Renderizado
// como» del configurador comprueba esta regla contra lo que de verdad se pinta.
const framePose = (a: string) => (a === "blink" ? "neutral" : "default");

const isHeavy = (name: string) => (FRAME_ANIMATIONS.find(([k]) => k === name)?.[1].usage ?? "general") === "specific";
const kbOf = (b: number) => `${Math.round(b / 1024)} KB`;

const field = "h-9 rounded-md border border-input bg-background px-2 text-sm";
const card = "rounded-xl border border-border bg-card p-4";

type ImgInfo = { src: string; kind: string; motion: string; natural: string; box: string; state: string };

// Lee lo que el componente pinta de verdad: ruta, tipo, movimiento y tamaños.
function useImgInfo() {
  const ref = useRef<HTMLDivElement>(null);
  const [info, setInfo] = useState<ImgInfo | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      const img = el.querySelector("img");
      const next: ImgInfo | null = img
        ? {
            src: img.getAttribute("src") ?? "",
            kind: img.dataset.kind ?? "",
            motion: img.dataset.motion ?? "",
            natural: `${img.naturalWidth}×${img.naturalHeight}`,
            state: img.parentElement?.dataset.xiaomoState ?? "",
            box: `${Math.round(img.getBoundingClientRect().width)}×${Math.round(img.getBoundingClientRect().height)}`,
          }
        : null;
      setInfo((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ["src", "data-motion", "data-kind", "data-xiaomo-state"] });
    el.addEventListener("load", read, true);
    return () => {
      observer.disconnect();
      el.removeEventListener("load", read, true);
    };
  }, []);
  return [ref, info] as const;
}

function Section({ id, title, hint, children }: { id: string; title: string; hint?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div>
        <h2 id={id} className="font-hanzi text-2xl font-semibold">{title}</h2>
        {hint && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export function XiaomoLab() {
  const t = useTranslations("Lab.items.xiaomo.ui");
  return (
    <div className="flex flex-col gap-12">
      <Configurator />
      <Gallery />
      <AnimationLab />
      <Sizes />
      <Contexts />
      <Performance />
      <span className="sr-only">{t("end")}</span>
    </div>
  );
}

// ───────────────────────── Configurador ─────────────────────────

function Configurator() {
  const t = useTranslations("Lab.items.xiaomo.ui");
  const { resolvedTheme, setTheme } = useTheme();
  // false en el servidor y true en el cliente ya hidratado: el estado del tema no se conoce antes.
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const dark = mounted && resolvedTheme === "dark";
  const [expression, setExpression] = useState<XiaomoExpression | "">("");
  const [animation, setAnimation] = useState<XiaomoAnimation>("none");
  const [size, setSize] = useState(128);
  const [reducedSim, setReducedSim] = useState(false);
  const [allowHeavy, setAllowHeavy] = useState(false);
  const [paused, setPaused] = useState(false);
  const [maxDuration, setMaxDuration] = useState(0);
  const [replay, setReplay] = useState(0);
  const [copied, setCopied] = useState(false);
  const [systemReduced, setSystemReduced] = useState<boolean | null>(null);
  const [ref, info] = useImgInfo();

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setSystemReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const isFrame = FRAME_ANIMATIONS.some(([k]) => k === animation);
  const incompatible = isFrame && expression !== "" && expression !== framePose(animation);
  const heavy = isHeavy(animation);
  const heavyBlocked = heavy && !allowHeavy;
  const fallbackName = FRAME_ANIMATIONS.find(([k]) => k === animation)?.[1].cssFallback;
  const props = [
    expression && `expression="${expression}"`,
    animation !== "none" && `animation="${animation}"`,
    heavy && allowHeavy && "allowHeavy",
    maxDuration > 0 && `maxDuration={${maxDuration}}`,
    `size={${size}}`,
  ].filter(Boolean);
  const jsx = `import { Xiaomo } from "@/components/mascot";\n\n<Xiaomo ${props.join(" ")} />`;

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(jsx);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }, [jsx]);

  const state = info?.state ?? "";
  const stateLabel = !info ? "—" : state === "reduced" ? (reducedSim ? t("stateReducedSim") : t("stateReducedSystem")) : t(`stateValues.${state || "static"}`);
  const rendered = !info
    ? "—"
    : info.kind === "icon"
      ? t("renderedIcon")
      : info.src.includes("/motion/webp/")
        ? t("renderedFrame")
        : info.motion
          ? t("renderedCss")
          : t("renderedStatic");

  return (
    <Section id="xiaomo-config" title={t("configTitle")} hint={t("configHint")}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
        <div className={cn(card, "flex min-h-72 flex-col items-center justify-center gap-4")}>
          <div ref={ref} tabIndex={0} aria-label={t("previewRegion")} className="flex min-h-[8rem] max-w-full items-center justify-center overflow-x-auto focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none" data-testid="xiaomo-preview">
            <Xiaomo
              expression={expression || undefined}
              animation={animation}
              size={size}
              paused={paused}
              reducedMotion={reducedSim ? "reduce" : "system"}
              allowHeavy={allowHeavy}
              maxDuration={maxDuration || undefined}
              replayKey={replay}
              eager
              alt={t("previewAlt")}
            />
          </div>
          <dl className="grid w-full grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-muted-foreground" data-testid="xiaomo-info">
            <dt>{t("stateTitle")}</dt><dd className="text-foreground" data-testid="xiaomo-state">{stateLabel}</dd>
            <dt>{t("renderedAs")}</dt><dd className="text-foreground">{rendered}</dd>
            <dt>{t("source")}</dt><dd className="break-all text-foreground">{info?.src ?? "—"}</dd>
            <dt>{t("natural")}</dt><dd className="text-foreground">{info?.natural ?? "—"}</dd>
            <dt>{t("shown")}</dt><dd className="text-foreground">{info?.box ?? "—"}</dd>
          </dl>
          {incompatible && <p role="status" className="text-sm text-keyword-text">{t("incompatible", { pose: framePose(animation) })}</p>}
          {heavyBlocked && <p role="status" data-testid="xiaomo-heavy-note" className="text-sm text-keyword-text">{t("heavyBlocked", { fallback: fallbackName ?? t("fallbackStatic") })}</p>}
        </div>

        <div className={cn(card, "flex flex-col gap-3")}>
          <label className="flex flex-col gap-1 text-sm">
            {t("expression")}
            <select className={field} value={expression} onChange={(e) => setExpression(e.target.value as XiaomoExpression | "")}>
              <option value="">{t("auto")}</option>
              {EXPRESSIONS.map((k) => <option key={k} value={k}>{xiaomoConfig.assets[k].label} · {k}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("animation")}
            <select className={field} value={animation} onChange={(e) => { setAnimation(e.target.value as XiaomoAnimation); setReplay((n) => n + 1); }}>
              <option value="none">{t("none")}</option>
              <optgroup label={t("typeCss")}>{CSS_ANIMATIONS.map(([k]) => <option key={k} value={k}>{k}</option>)}</optgroup>
              <optgroup label={t("typeFrames")}>{FRAME_ANIMATIONS.map(([k]) => <option key={k} value={k}>{k}</option>)}</optgroup>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("size")}: {size} px
            <select className={field} value={size} onChange={(e) => setSize(Number(e.target.value))}>
              {SIZES.map((s) => <option key={s} value={s}>{s} px</option>)}
            </select>
          </label>
          <fieldset className="flex flex-col gap-1 text-sm">
            <legend className="mb-1">{t("theme")}</legend>
            <div className="flex gap-2">
              <Button type="button" size="sm" variant={mounted && !dark ? "default" : "outline"} aria-pressed={mounted && !dark} className="flex-1" onClick={() => setTheme("light")}>{t("themeLight")}</Button>
              <Button type="button" size="sm" variant={dark ? "default" : "outline"} aria-pressed={dark} className="flex-1" onClick={() => setTheme("dark")}>{t("themeDark")}</Button>
            </div>
            <span className="text-xs text-muted-foreground">{t("themeNote")}</span>
          </fieldset>
          <label className="flex flex-col gap-1 text-sm">
            {t("maxDuration")}
            <select className={field} value={maxDuration} onChange={(e) => { setMaxDuration(Number(e.target.value)); setReplay((n) => n + 1); }} data-testid="xiaomo-max-duration">
              <option value={0}>{t("maxDurationNone")}</option>
              {[1000, 3000, 5000].map((ms) => <option key={ms} value={ms}>{ms} ms</option>)}
            </select>
            <span className="text-xs text-muted-foreground">{t("maxDurationHint")}</span>
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1 size-4" checked={allowHeavy} onChange={(e) => setAllowHeavy(e.target.checked)} />
            <span>{t("allowHeavy")}<span className="block text-xs text-muted-foreground">{t("allowHeavyHint")}</span></span>
          </label>
          <fieldset className="flex flex-col gap-1 text-sm">
            <legend className="mb-1">{t("motion")}</legend>
            <div className="flex gap-2">
              <Button type="button" size="sm" variant={reducedSim ? "outline" : "default"} aria-pressed={!reducedSim} className="flex-1" onClick={() => setReducedSim(false)}>{t("motionNormal")}</Button>
              <Button type="button" size="sm" variant={reducedSim ? "default" : "outline"} aria-pressed={reducedSim} className="flex-1" onClick={() => setReducedSim(true)}>{t("motionReduced")}</Button>
            </div>
            <span className="text-xs text-muted-foreground">
              {t("systemMotion", { value: systemReduced === null ? "…" : systemReduced ? t("yes") : t("no") })}
            </span>
          </fieldset>
          <fieldset className="flex flex-col gap-1 text-sm">
            <legend className="mb-1">{t("pauseManual")}</legend>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
              {paused ? <Play aria-hidden /> : <Pause aria-hidden />} {paused ? t("play") : t("pause")}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => { setPaused(false); setReplay((n) => n + 1); }}>
              <RotateCcw aria-hidden /> {t("restart")}
            </Button>
          </div>
          <span className="text-xs text-muted-foreground">{t("pauseHint")}</span>
          </fieldset>
        </div>
      </div>

      <div className={cn(card, "flex flex-col gap-2")}>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-medium">{t("jsx")}</h3>
          <Button type="button" size="sm" variant="outline" onClick={copy}>
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />} {copied ? t("copied") : t("copy")}
          </Button>
        </div>
        <pre tabIndex={0} aria-label={t("jsx")} className="overflow-x-auto rounded-lg bg-muted p-3 text-xs focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none" data-testid="xiaomo-jsx"><code>{jsx}</code></pre>
      </div>
    </Section>
  );
}

// ───────────────────────── Galería de expresiones ─────────────────────────

function Gallery() {
  const t = useTranslations("Lab.items.xiaomo.ui");
  const [selected, setSelected] = useState<XiaomoExpression>("default");
  return (
    <Section id="xiaomo-gallery" title={t("galleryTitle")} hint={t("galleryHint", { n: EXPRESSIONS.length })}>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
        {EXPRESSIONS.map((k) => (
          <li key={k}>
            <button
              type="button"
              aria-pressed={selected === k}
              onClick={() => setSelected(k)}
              className={cn(card, "flex w-full flex-col items-center gap-2 text-center transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none", selected === k && "border-primary ring-2 ring-primary/40")}
            >
              <Xiaomo expression={k} size={96} />
              <span className="text-sm font-medium">{xiaomoConfig.assets[k].label}</span>
              <code className="text-xs text-muted-foreground">{k}</code>
            </button>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">{t("gallerySelected")} <code className="text-foreground">{selected}</code></p>
    </Section>
  );
}

// ───────────────────────── Laboratorio de animaciones ─────────────────────────

function AnimCard({ name, meta, type }: { name: XiaomoAnimation; meta: Meta; type: "css" | "frames" }) {
  const t = useTranslations("Lab.items.xiaomo.ui");
  // Empieza en pausa: un WebP animado solo se descarga cuando se reproduce.
  const [paused, setPaused] = useState(true);
  const [replay, setReplay] = useState(0);
  const compat = type === "css" ? t("compatAll") : t("compatFixed", { pose: framePose(name) });
  return (
    <li className={cn(card, "flex flex-col gap-3")} data-testid={`anim-${name}`}>
      <div className="flex items-center gap-3">
        <div className="flex size-20 shrink-0 items-center justify-center rounded-lg bg-muted">
          <Xiaomo animation={name} expression={type === "frames" ? (framePose(name) as XiaomoExpression) : undefined} size={64} paused={paused} replayKey={replay} allowHeavy />
        </div>
        <div className="min-w-0">
          <p className="font-medium">{meta.label ?? name}</p>
          <code className="text-xs text-muted-foreground">{name}</code>
          <p className="mt-1">
            <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", type === "css" ? "bg-muted text-foreground" : "bg-primary text-primary-foreground")}>
              {type === "css" ? t("typeCssShort") : t("typeFramesShort")}
            </span>
            {type === "frames" && meta.bytes != null && (
              <span className={cn("ml-1 rounded-full px-2 py-0.5 text-[11px] font-medium", isHeavy(name) ? "bg-destructive/15 text-destructive" : "bg-muted text-muted-foreground")} data-testid={isHeavy(name) ? `heavy-${name}` : undefined}>
                {kbOf(meta.bytes)}{isHeavy(name) ? ` · ${t("heavyTag")}` : ""}
              </span>
            )}
          </p>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {meta.durationMs} ms · {meta.iterations === "infinite" ? t("loop") : t("once")} · {compat}
      </p>
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="outline" aria-pressed={!paused} onClick={() => setPaused((p) => !p)}>
          {paused ? <Play aria-hidden /> : <Pause aria-hidden />} {paused ? t("play") : t("pause")}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => { setPaused(false); setReplay((n) => n + 1); }}>
          <RotateCcw aria-hidden /> {t("restart")}
        </Button>
      </div>
    </li>
  );
}

function AnimationLab() {
  const t = useTranslations("Lab.items.xiaomo.ui");
  return (
    <Section id="xiaomo-animations" title={t("labTitle")} hint={t("labHint", { css: CSS_ANIMATIONS.length, frames: FRAME_ANIMATIONS.length, n: CSS_ANIMATIONS.length + FRAME_ANIMATIONS.length })}>
      <ul className="grid gap-3 sm:grid-cols-2">
        {CSS_ANIMATIONS.map(([k, m]) => <AnimCard key={k} name={k} meta={m} type="css" />)}
        {FRAME_ANIMATIONS.map(([k, m]) => <AnimCard key={k} name={k} meta={m} type="frames" />)}
      </ul>
    </Section>
  );
}

// ───────────────────────── Tamaños ─────────────────────────

function SizeCell({ size, wide }: { size: number; wide?: boolean }) {
  const t = useTranslations("Lab.items.xiaomo.ui");
  const [ref, info] = useImgInfo();
  const [w, h] = info?.box.split("×").map(Number) ?? [0, 0];
  const [nw, nh] = info?.natural.split("×").map(Number) ?? [0, 0];
  const square = w > 0 && w === h && (nw === nh || nw === 0);
  const kind = info?.kind === "icon" ? "SVG" : info ? `WebP ${info.src.includes("/512/") ? 512 : 256}` : "—";
  return (
    <li className={cn(card, "flex min-w-0 flex-col items-center gap-2 text-center", wide && "max-w-full")} data-testid={`size-${size}`}>
      <div ref={ref} tabIndex={size >= 128 ? 0 : undefined} aria-label={size >= 128 ? t("sizeRegion", { size }) : undefined} className="flex min-h-14 max-w-full items-end justify-center overflow-x-auto focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"><Xiaomo size={size} eager /></div>
      <p className="text-sm font-medium tabular-nums">{size} px</p>
      <p className="text-xs text-muted-foreground" data-testid={`size-${size}-kind`}>{kind}</p>
      <p className="text-xs text-muted-foreground tabular-nums">{info?.natural ?? "—"} → {info?.box ?? "—"}</p>
      <p className={cn("text-xs", square ? "text-muted-foreground" : "text-destructive")}>{square ? t("noDeform") : t("deform")}</p>
    </li>
  );
}

function Sizes() {
  const t = useTranslations("Lab.items.xiaomo.ui");
  return (
    <Section id="xiaomo-sizes" title={t("sizesTitle")} hint={t("sizesHint")}>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
        {SIZES.filter((s) => s < 128).map((s) => <SizeCell key={s} size={s} />)}
      </ul>
      <ul className="flex flex-wrap items-start gap-3">
        {SIZES.filter((s) => s >= 128).map((s) => <SizeCell key={s} size={s} wide />)}
      </ul>
    </Section>
  );
}

// ───────────────────────── Contextos ─────────────────────────

const CONTEXTS: { key: string; expression: XiaomoExpression; animation: XiaomoAnimation }[] = [
  { key: "welcome", expression: "greeting", animation: "greet" },
  { key: "empty", expression: "encouraging", animation: "none" },
  { key: "correct", expression: "happy", animation: "jump" },
  { key: "wrong", expression: "confused", animation: "none" },
  { key: "hint", expression: "explaining", animation: "none" },
  { key: "celebrate", expression: "celebrating", animation: "celebrate" },
  { key: "loading", expression: "thinking", animation: "loading" },
];

function Contexts() {
  const t = useTranslations("Lab.items.xiaomo.ui");
  const [replay, setReplay] = useState(0);
  return (
    <Section id="xiaomo-contexts" title={t("contextTitle")} hint={t("contextHint")}>
      <div>
        <Button type="button" size="sm" variant="outline" onClick={() => setReplay((n) => n + 1)}>
          <RotateCcw aria-hidden /> {t("contextReplay")}
        </Button>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {CONTEXTS.map((c) => (
          <li key={c.key} className={cn(card, "flex items-center gap-4")}>
            <Xiaomo expression={c.expression} animation={c.animation} size={80} replayKey={replay} className="shrink-0" />
            <div className="min-w-0">
              <p className="font-medium">{t(`ctx.${c.key}.title`)}</p>
              <p className="text-sm text-muted-foreground">{t(`ctx.${c.key}.text`)}</p>
              <code className="text-xs text-muted-foreground">{c.expression}{c.animation !== "none" ? ` + ${c.animation}` : ""}</code>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}

// ───────────────────────── Rendimiento ─────────────────────────

function collectPaths(): string[] {
  const out = new Set<string>();
  const walk = (v: unknown) => {
    if (typeof v === "string" && v.startsWith("/mascot/")) out.add(v);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(xiaomoConfig.assets);
  walk(xiaomoConfig.icon);
  FRAME_ANIMATIONS.forEach(([, m]) => walk(m));
  return [...out].sort();
}

type Check = { path: string; ok: boolean; bytes: number | null };

function Performance() {
  const t = useTranslations("Lab.items.xiaomo.ui");
  const [checks, setChecks] = useState<Check[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState<{ total: number; animated: number } | null>(null);

  const verify = async () => {
    setBusy(true);
    const result = await Promise.all(
      collectPaths().map(async (path): Promise<Check> => {
        try {
          const res = await fetch(path, { method: "HEAD", cache: "no-store" });
          const len = res.headers.get("content-length");
          return { path, ok: res.ok, bytes: len ? Number(len) : null };
        } catch {
          return { path, ok: false, bytes: null };
        }
      }),
    );
    setChecks(result);
    setBusy(false);
  };

  const measure = () => {
    const names = performance.getEntriesByType("resource").map((e) => e.name).filter((n) => n.includes("/mascot/xiaomo/"));
    setLoaded({ total: names.length, animated: names.filter((n) => n.includes("/motion/webp/")).length });
  };

  const missing = checks?.filter((c) => !c.ok) ?? [];
  const totalBytes = checks?.reduce((sum, c) => sum + (c.bytes ?? 0), 0) ?? 0;
  const kb = (b: number) => `${(b / 1024).toFixed(1)} KB`;

  return (
    <Section id="xiaomo-perf" title={t("perfTitle")} hint={t("perfHint")}>
      <div className={cn(card, "flex flex-col gap-3")}>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={verify} disabled={busy}>{t("perfVerify")}</Button>
          <Button type="button" size="sm" variant="outline" onClick={measure}>{t("perfMeasure")}</Button>
        </div>
        {checks && (
          <div role="status" data-testid="xiaomo-perf-result" className="text-sm">
            <p className={missing.length ? "text-destructive" : "text-foreground"}>
              {missing.length ? t("perfMissing", { n: missing.length, total: checks.length }) : t("perfAllOk", { total: checks.length })} · {t("perfWeight", { size: kb(totalBytes) })}
            </p>
            {missing.length > 0 && <ul className="mt-1 list-inside list-disc text-xs">{missing.map((c) => <li key={c.path}><code>{c.path}</code></li>)}</ul>}
            <details className="mt-2">
              <summary className="cursor-pointer text-xs text-muted-foreground">{t("perfDetail")}</summary>
              <ul className="mt-1 grid gap-0.5 text-xs">
                {checks.map((c) => (
                  <li key={c.path} className="flex justify-between gap-3"><code className="break-all">{c.path}</code><span className="tabular-nums">{c.ok ? (c.bytes != null ? kb(c.bytes) : "ok") : "404"}</span></li>
                ))}
              </ul>
            </details>
          </div>
        )}
        {loaded && (
          <p role="status" data-testid="xiaomo-perf-loaded" className="text-sm">{t("perfLoaded", { total: loaded.total, animated: loaded.animated })}</p>
        )}
      </div>

      <div className={cn(card, "flex flex-col gap-3")}>
        <h3 className="text-sm font-medium">{t("failTitle")}</h3>
        <p className="text-sm text-muted-foreground">{t("failText")}</p>
        <div className="flex items-end gap-6" data-testid="xiaomo-fail">
          <figure className="flex flex-col items-center gap-1"><Xiaomo basePath="/no-existe" size={96} alt={t("failAlt")} className="rounded-md border border-dashed border-border" /><figcaption className="text-xs text-muted-foreground">96 px</figcaption></figure>
          <figure className="flex flex-col items-center gap-1"><Xiaomo basePath="/no-existe" size={24} alt={t("failAlt")} className="rounded-sm border border-dashed border-border" /><figcaption className="text-xs text-muted-foreground">24 px</figcaption></figure>
        </div>
      </div>
    </Section>
  );
}
