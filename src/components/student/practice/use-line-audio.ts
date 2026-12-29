"use client";

import { useEffect, useRef, useState } from "react";
import { lineText, type ReadingLine } from "@/lib/reading";
import { speakChinese, stopChinese } from "@/lib/speech";

/** Lo que suena: una oración o varias seguidas. `playing` es la que se oye ahora. */
export function useLineAudio(lines: readonly ReadingLine[]) {
  const [playing, setPlaying] = useState<number | null>(null);
  // Cada orden nueva invalida la anterior: al cortarse un audio también llega su aviso de fin.
  const turn = useRef(0);
  const stop = () => {
    turn.current += 1;
    stopChinese();
    setPlaying(null);
  };
  const play = (from: number, to = from) => {
    const mine = ++turn.current;
    const say = (i: number) => {
      setPlaying(i);
      speakChinese(lineText(lines[i]), undefined, () => {
        if (turn.current !== mine) return;
        if (i < to) say(i + 1);
        else setPlaying(null);
      });
    };
    say(from);
  };
  useEffect(() => () => {
    turn.current += 1;
    stopChinese();
  }, []);
  return { playing, play, stop };
}
