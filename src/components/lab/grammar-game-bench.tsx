"use client";

import { useMemo } from "react";
import type { GrammarAiResult } from "@/actions/grammar-ai";
import { GrammarGame } from "@/components/student/grammar-game";
import type { GrammarAiCalls } from "@/components/student/practice/use-grammar-ai";
import { composeVerdict, needsAi } from "@/lib/grammar-ai";
import type { GrammarItem } from "@/lib/grammar-practice";

// Banco de pruebas (/lab/xiaomo/pilot?p=gramatica-ia): Gramática de Practicar con la IA SIMULADA,
// sin sesión y sin llamar a DeepSeek ni a la base. Respuestas fijas para las pruebas y las capturas:
// con 很 → correcta y con el patrón; con 要 → correcta sin el patrón; con 去想 → incorrecta;
// con 吗 → la IA no responde; lo demás, correcta pero cambia el sentido.

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function fakeCalls(items: GrammarItem[]): GrammarAiCalls {
  return {
    async review(promptId, text): Promise<GrammarAiResult> {
      await wait(600);
      const item = items.find((i) => i.prompt.id === promptId);
      const need = item && needsAi(text, item.prompt);
      if (!item || !need) return { kind: "skip" };
      if (need.answer.includes("吗")) return { kind: "unavailable" };
      const correct = !need.answer.includes("去想");
      const sameMeaning = need.answer.includes("很") || need.answer.includes("要") || !correct;
      const explanation = !correct
        ? "想 va antes del verbo: primero «querer» y después «ir» (simulada)."
        : sameMeaning
          ? "Tu frase es correcta y dice lo mismo (respuesta simulada del banco de pruebas)."
          : "Es chino correcto, pero no dice lo que pide la consigna (simulada).";
      return { kind: "verdict", verdict: composeVerdict(need.usesPattern, { correct, sameMeaning }), explanation, suggested: item.prompt.answers[0].replace(/。$/, ""), reviewed: false };
    },
    async dispute() {
      return true;
    },
  };
}

export function GrammarGameAiBench({ items }: { items: GrammarItem[] }) {
  // Las llamadas deben ser estables entre renders (el hook las usa como dependencia).
  const calls = useMemo(() => fakeCalls(items), [items]);
  return <GrammarGame items={items} ai={calls} />;
}
