"use client";

import "./voice-drop.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import { speakChinese } from "@/lib/speech";

// La voz como protagonista, en los ejercicios donde solo se oye («Escuchar», «Tonos»): un botón redondo
// sobre cinco cuerdas. La pantalla pone --drop, el tamaño del botón.

/** Dice una palabra y avisa mientras suena. */
export function useVoice() {
  const [playing, setPlaying] = useState(false);
  const turn = useRef(0);
  const say = useCallback((text: string) => {
    const mine = ++turn.current;
    // La voz anterior avisa su final al cortarse: solo cuenta el de la última.
    speakChinese(text, undefined, () => { if (turn.current === mine) setPlaying(false); });
    setPlaying(true);
  }, []);
  // Si nadie avisa el final (sin voz china en el equipo), las cuerdas no se quedan vibrando.
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setPlaying(false), 6000);
    return () => clearTimeout(timer);
  }, [playing]);
  return { say, playing };
}

export function VoiceDrop({ playing, onSay }: { playing: boolean; onSay: () => void }) {
  return (
    <div className="voz">
      <Strings playing={playing} />
      <button type="button" className="voz-drop" aria-label="Escuchar otra vez" onClick={onSay}><Volume2 strokeWidth={1.75} aria-hidden /></button>
    </div>
  );
}

/** Cinco cuerdas detrás del botón: quietas en silencio, vibran mientras suena la voz. No dibujan el tono. */
function Strings({ playing }: { playing: boolean }) {
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const draw = (phase: number) => {
      const [w, h] = [el.clientWidth, el.clientHeight];
      const radius = (el.nextElementSibling as HTMLElement).offsetHeight / 2;
      const gap = Math.min(radius / 2, 40);
      Array.from(el.children).forEach((path, k) => {
        const y = h / 2 + (k - 2) * gap;
        let d = `M0 ${y}`;
        if (playing) {
          for (let x = 0; x <= w; x += 3) {
            const far = Math.abs(x - w / 2);
            d += `L${x} ${(y + gap * 0.34 * Math.exp(-(((far - radius * 0.8) / (w * 0.16)) ** 2)) * Math.sin(far / 6.5 - phase)).toFixed(1)}`;
          }
        } else d += `H${w}`;
        path.setAttribute("d", d);
      });
    };
    let frame = 0;
    const start = performance.now();
    const loop = (now: number) => {
      draw((now - start) / 70);
      frame = requestAnimationFrame(loop);
    };
    if (playing && !calm) frame = requestAnimationFrame(loop);
    const resize = new ResizeObserver(() => draw(0));
    resize.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
    };
  }, [playing]);
  return <svg ref={svg} aria-hidden className="voz-strings">{[0, 1, 2, 3, 4].map((k) => <path key={k} />)}</svg>;
}
