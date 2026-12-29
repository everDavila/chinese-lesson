"use client";

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import type HanziWriter from "hanzi-writer";
import type { StrokeData } from "@/lib/lesson-types";

// Una casilla para escribir UN carácter trazo a trazo, con el modo quiz de Hanzi Writer (valida cada trazo al
// dibujarlo). Ocupa todo su contenedor y se ajusta si este cambia de tamaño. Quien la usa cambia la `key` para
// pasar de carácter o empezar de nuevo. La de varias casillas a la vez (clase, laboratorio) es `stroke-cells.tsx`.

export type WritePadHandle = { /** Dibuja el carácter en su orden; se cumple al terminar. */ show: () => Promise<void> };

// Con guía es más permisivo y da pista antes: los valores de `stroke-cells.tsx`.
const SETTINGS = { guide: { leniency: 1.5, hint: 2 }, free: { leniency: 1, hint: 3 } } as const;
const box = (side: number) => ({ width: side, height: side, padding: side * 0.06 });

/** El motor solo entiende colores hexadecimales y los tokens están en oklch: se pintan y se leen. */
function hex(element: HTMLElement, token: string): string {
  const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!context) return "#444444";
  context.fillStyle = getComputedStyle(element).getPropertyValue(token).trim();
  context.fillRect(0, 0, 1, 1);
  return `#${[...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map((n) => n.toString(16).padStart(2, "0")).join("")}`;
}

export function WritePad({ char, data, guide, label, onMiss, onStroke, onDone, ref }: {
  char: string;
  data: StrokeData;
  /** Con el contorno debajo; se puede cambiar a mitad. */
  guide: boolean;
  label: string;
  /** Un trazo que no era: cuál tocaba (desde 0) y si ya sale la pista. */
  onMiss: (stroke: number, hinted: boolean) => void;
  onStroke: (stroke: number) => void;
  onDone: () => void;
  ref?: Ref<WritePadHandle>;
}) {
  const target = useRef<HTMLDivElement>(null);
  const writer = useRef<HanziWriter | null>(null);
  const live = useRef({ guide, onMiss, onStroke, onDone });
  useEffect(() => {
    live.current = { guide, onMiss, onStroke, onDone };
  });

  useImperativeHandle(ref, () => ({
    async show() {
      writer.current?.cancelQuiz();
      await writer.current?.animateCharacter();
    },
  }));

  useEffect(() => {
    const element = target.current;
    if (!element) return;
    let gone = false;
    const resize = new ResizeObserver(() => {
      if (element.clientWidth) writer.current?.updateDimensions(box(element.clientWidth));
    });
    // Sin conexión puede no llegar el motor: la casilla queda vacía y «No me sale» deja seguir.
    import("hanzi-writer").then(({ default: HW }) => {
      if (gone) return;
      const { leniency, hint } = SETTINGS[live.current.guide ? "guide" : "free"];
      const side = element.clientWidth || 280;
      const w = HW.create(element, char, {
        ...box(side),
        showCharacter: false,
        showOutline: live.current.guide,
        strokeColor: hex(element, "--hanzi-ink"),
        outlineColor: hex(element, "--stroke-ghost"),
        drawingColor: hex(element, "--foreground"),
        highlightColor: hex(element, "--rating-4"),
        // Un segundo entre trazos (lo de fábrica) son 25 s en 篮.
        delayBetweenStrokes: 250,
        drawingWidth: Math.max(9, side / 34),
        charDataLoader: (_, onLoad) => onLoad(data),
      });
      writer.current = w;
      resize.observe(element);
      void w.quiz({
        leniency,
        showHintAfterMisses: hint,
        onMistake: (s) => { if (!gone) live.current.onMiss(s.strokeNum, s.mistakesOnStroke >= hint); },
        onCorrectStroke: (s) => { if (!gone) live.current.onStroke(s.strokeNum); },
        onComplete: () => { if (!gone) live.current.onDone(); },
      });
    }, () => {});
    return () => {
      gone = true;
      resize.disconnect();
      writer.current?.cancelQuiz();
      writer.current = null;
      element.replaceChildren();
    };
    // Se monta una vez por carácter e intento: quien la usa cambia la `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (guide) void writer.current?.showOutline();
    else void writer.current?.hideOutline();
  }, [guide]);

  return <div ref={target} role="application" aria-label={label} className="absolute inset-0 cursor-crosshair touch-none [&>svg]:block" />;
}
