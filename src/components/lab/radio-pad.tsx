"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import { moveSignal, startSignal, stopSignal } from "@/lib/radio-sound";
import { resample, toneHeight, type HuntTone, type Point } from "@/lib/tone-radio";

// La zona de trazo de «La radio de Xiaomo»: tres bandas de altura (alto, medio, bajo), la
// estática dibujada como rayitas y el trazo del dedo. Con `compare` muestra la curva del tono
// (continua) y la del jugador (discontinua). La señal suena en vivo mientras se traza.

const PAD = 26; // margen vertical
const SIDE = 16; // margen horizontal
const BANDS: [string, number][] = [["alto", 0.8], ["medio", 0.5], ["bajo", 0.2]];

export type PadCompare = { tone: HuntTone; mine: number[] | null };
type Dash = { x: number; y: number; l: number };

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

function makeNoise(): Dash[] {
  return Array.from({ length: 46 }, () => ({ x: 0.14 + Math.random() * 0.82, y: 0.03 + Math.random() * 0.94, l: 4 + Math.random() * 14 }));
}

export function TonePad({
  enabled,
  listening,
  sound,
  noise,
  compare,
  hint,
  label,
  onDrawing,
  onStroke,
  onShort,
}: {
  /** Acepta trazos. */
  enabled: boolean;
  /** Suena el audio: la zona está bloqueada y lo dice, en vez de ignorar el dedo sin explicar. */
  listening: boolean;
  /** Suena la señal en vivo. */
  sound: boolean;
  /** Dibuja la estática. */
  noise: boolean;
  compare: PadCompare | null;
  hint: string;
  label: string;
  onDrawing: (active: boolean) => void;
  /** Alturas del trazo (12 tramos) al soltar. */
  onStroke: (heights: number[]) => void;
  /** El trazo fue muy corto: no cuenta. */
  onShort: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const points = useRef<Point[]>([]);
  const dashes = useRef<Dash[]>(makeNoise());
  const active = useRef(false);
  const size = useRef({ w: 0, h: 0 });
  const live = useRef({ compare, noise });
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    live.current = { compare, noise };
  }, [compare, noise]);

  // Un trazo nuevo en cada fragmento o reintento: se borra el anterior y se cambia la estática.
  useEffect(() => {
    if (!enabled) return;
    points.current = [];
    dashes.current = makeNoise();
  }, [enabled, compare]);

  const draw = useRef(() => {});
  useEffect(() => {
    draw.current = () => {
      const el = canvas.current;
      const ctx = el?.getContext("2d");
      const { w, h } = size.current;
      if (!el || !ctx || !w) return;
      const x = (f: number) => SIDE + f * (w - 2 * SIDE);
      const y = (p: number) => PAD + (1 - p) * (h - 2 * PAD);
      ctx.clearRect(0, 0, w, h);
      ctx.font = "11px Inter, sans-serif";
      ctx.textBaseline = "middle";
      for (const [name, p] of BANDS) {
        ctx.beginPath();
        ctx.setLineDash([3, 5]);
        ctx.lineWidth = 1;
        ctx.strokeStyle = css("--border");
        ctx.moveTo(48, y(p));
        ctx.lineTo(w - 10, y(p));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = css("--muted-foreground");
        ctx.fillText(name, 10, y(p));
      }
      const { compare: cmp, noise: showNoise } = live.current;
      if (showNoise) {
        ctx.strokeStyle = css("--muted-foreground");
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = 0.35;
        for (const d of dashes.current) {
          ctx.beginPath();
          ctx.moveTo(x(d.x), 8 + d.y * (h - 16));
          ctx.lineTo(x(d.x) + d.l, 8 + d.y * (h - 16));
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      const line = (pts: [number, number][], color: string, dash: number[], width: number) => {
        if (pts.length < 2) return;
        ctx.beginPath();
        ctx.setLineDash(dash);
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.stroke();
        ctx.setLineDash([]);
      };
      if (cmp) {
        line(Array.from({ length: 31 }, (_, i) => [x(i / 30), y(toneHeight(cmp.tone, i / 30))]), css("--gold"), [], 6);
        if (cmp.mine) line(cmp.mine.map((p, i): [number, number] => [x(i / (cmp.mine!.length - 1)), y(p)]), css("--foreground"), [8, 7], 4);
      } else if (points.current.length) {
        line(points.current.map((p): [number, number] => [x(p.x), y(p.y)]), css("--gold"), [], 5);
      }
    };
    draw.current();
  });

  // Tamaño real (con la densidad de píxeles) y estática que se mueve, salvo movimiento reducido.
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const fit = () => {
      const r = el.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      if (!r.width) return;
      size.current = { w: r.width, h: r.height };
      el.width = Math.round(r.width * dpr);
      el.height = Math.round(r.height * dpr);
      el.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw.current();
    };
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    fit();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = reduce
      ? undefined
      : setInterval(() => {
          if (live.current.noise && !live.current.compare && !points.current.length) {
            dashes.current = makeNoise();
            draw.current();
          }
        }, 110);
    return () => {
      observer.disconnect();
      if (timer) clearInterval(timer);
    };
  }, []);

  // Si se deshabilita a media pulsación (se acabó el tiempo o cambió el fragmento), se corta la señal.
  useEffect(() => {
    if (enabled) return;
    if (active.current) {
      active.current = false;
      onDrawing(false);
    }
    stopSignal();
  }, [enabled, onDrawing]);

  const pos = (e: React.PointerEvent): Point => {
    const r = canvas.current!.getBoundingClientRect();
    const px = (e.clientX - r.left - SIDE) / (r.width - 2 * SIDE);
    const py = 1 - (e.clientY - r.top - PAD) / (r.height - 2 * PAD);
    return { x: Math.min(1, Math.max(0, px)), y: Math.min(1, Math.max(0, py)) };
  };

  const finish = () => {
    if (!active.current) return;
    active.current = false;
    stopSignal();
    onDrawing(false);
    const heights = resample(points.current);
    points.current = [];
    setDrawn(false);
    draw.current();
    if (heights) onStroke(heights);
    else onShort();
  };

  return (
    <div className="relative">
      <canvas
        ref={canvas}
        role="img"
        aria-label={label}
        className="block h-[210px] w-full touch-none rounded-xl border border-border bg-card"
        onPointerDown={(e) => {
          if (!enabled) return;
          e.preventDefault();
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {}
          active.current = true;
          onDrawing(true);
          const p = pos(e);
          points.current = [p];
          setDrawn(true);
          if (sound) startSignal(p.y);
          draw.current();
        }}
        onPointerMove={(e) => {
          if (!active.current) return;
          const p = pos(e);
          points.current.push(p);
          if (sound) moveSignal(p.y);
          draw.current();
        }}
        onPointerUp={finish}
        onPointerCancel={finish}
      />
      {enabled && !drawn && !compare && (
        <span className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-xs text-muted-foreground">{hint}</span>
      )}
      {listening && (
        <div
          role="status"
          className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 rounded-xl bg-background/70 text-sm font-medium"
        >
          <Volume2 aria-hidden className="size-6" />
          <span>Escucha…</span>
          <span className="text-xs font-normal text-muted-foreground">Podrás dibujar al terminar el audio</span>
        </div>
      )}
    </div>
  );
}
