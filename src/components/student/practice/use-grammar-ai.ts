"use client";

import { useCallback, useRef, useState } from "react";
import { disputeGrammarVerdict, reviewGrammarAnswer, type GrammarAiResult } from "@/actions/grammar-ai";

// Revisión con IA de una frase de Gramática que no está en la base (BRIEF-GRAMATICA-IA.md).
// Un solo hook para el piloto /lab/gramatica y para Gramática en Practicar: pide el veredicto,
// descarta respuestas viejas y guarda si el alumno ya marcó «¿No estás de acuerdo?».
// Las llamadas reales son las server actions de src/actions/grammar-ai.ts; el banco de pruebas
// sin sesión pasa unas simuladas para no llamar a DeepSeek.

export type GrammarAiState = { kind: "loading" } | { kind: "not-hanzi-only" } | GrammarAiResult;

export type GrammarAiCalls = {
  review: (promptId: string, text: string) => Promise<GrammarAiResult>;
  dispute: (promptId: string, text: string) => Promise<boolean>;
};

const SERVER: GrammarAiCalls = { review: reviewGrammarAnswer, dispute: disputeGrammarVerdict };

/** Si en este tiempo no hay respuesta, se da por caída: el ejercicio nunca se queda esperando. */
const GIVE_UP_MS = 15_000;

export function useGrammarAi(calls: GrammarAiCalls = SERVER) {
  const [state, setState] = useState<GrammarAiState | null>(null);
  const [disputed, setDisputed] = useState(false);
  // Cada revisión lleva un número: si el alumno cambia la frase o la consigna mientras la IA
  // responde, esa respuesta vieja se descarta.
  const request = useRef(0);

  const reset = useCallback(() => {
    request.current++;
    setState(null);
    setDisputed(false);
  }, []);

  /** Muestra un estado sin consultar (p. ej. «escríbela solo en caracteres»). */
  const show = useCallback((next: GrammarAiState | null) => {
    request.current++;
    setState(next);
    setDisputed(false);
  }, []);

  /** Pide el veredicto. Devuelve el resultado, o null si mientras tanto se pidió otra cosa. */
  const ask = useCallback(
    async (promptId: string, text: string): Promise<GrammarAiResult | null> => {
      const id = ++request.current;
      setState({ kind: "loading" });
      setDisputed(false);
      let timer: ReturnType<typeof setTimeout> | undefined;
      let r: GrammarAiResult;
      try {
        r = await Promise.race([
          calls.review(promptId, text),
          new Promise<GrammarAiResult>((resolve) => {
            timer = setTimeout(() => resolve({ kind: "unavailable" }), GIVE_UP_MS);
          }),
        ]);
      } catch {
        r = { kind: "unavailable" };
      } finally {
        clearTimeout(timer);
      }
      if (id !== request.current) return null;
      setState(r);
      return r;
    },
    [calls],
  );

  /** «¿No estás de acuerdo?»: marca la frase para el equipo. No espera la respuesta. */
  const dispute = useCallback(
    (promptId: string, text: string) => {
      setDisputed(true);
      void calls.dispute(promptId, text).catch(() => false);
    },
    [calls],
  );

  return { state, disputed, ask, show, reset, dispute };
}
