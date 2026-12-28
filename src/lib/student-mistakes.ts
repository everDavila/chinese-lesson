import "server-only";

import { allGrammarItems, type GrammarItem } from "./grammar-practice";
import { planMistakes, planSenses, type MistakeStep } from "./mistakes-practice";
import { loadAnswers } from "./student-struggles";

// «Mis errores» (src/lib/mistakes-practice.ts) con la memoria del alumno: la tanda, las consignas de
// Gramática ya elegidas y otras palabras que ya respondió, para completar las opciones.

/** Para completar opciones: palabras que ya vio en Practicar, fuera de la tanda. */
const POOL_SIZE = 12;

export type MistakesPlan = {
  steps: MistakeStep[];
  /** La consigna de cada paso de Gramática, por su posición en `steps`. */
  grammar: Record<number, GrammarItem>;
  /** Las palabras de la tanda y las de relleno, para cargar la lección. */
  senseIds: string[];
};

/** null si no se pudo leer la memoria; `steps` vacío si no hay errores que practicar. */
export async function getMistakesPlan(rng: () => number = Math.random): Promise<MistakesPlan | null> {
  const answers = await loadAnswers();
  if (!answers) return null;
  const planned = planMistakes(answers);

  // Gramática: la consigna fallada si se sabe; si no, otra del mismo punto que no haya salido ya.
  const items = allGrammarItems();
  const used = new Set<string>();
  const grammar: Record<number, GrammarItem> = {};
  const steps: MistakeStep[] = [];
  for (const s of planned) {
    if (s.kind !== "grammar") {
      steps.push(s);
      continue;
    }
    const failed = s.item;
    const known = failed && !used.has(failed) ? items.find((it) => it.prompt.id === failed) : undefined;
    const options = items.filter((it) => it.point.id === s.point && it.prompt.id && !used.has(it.prompt.id));
    const pick = known ?? options[Math.floor(rng() * options.length)];
    if (!pick?.prompt.id) continue;
    used.add(pick.prompt.id);
    grammar[steps.length] = pick;
    steps.push(s);
  }

  const words = planSenses(steps);
  const inPlan = new Set(words);
  const pool = [...new Set(answers.flatMap((a) => [a.senseId, a.chosenSense]).filter((id): id is string => !!id && !inPlan.has(id)))].slice(0, POOL_SIZE);
  return { steps, grammar, senseIds: [...words, ...pool] };
}

/** Cuántas preguntas tendría la tanda (0: no hay errores que practicar). */
export async function countMistakes(): Promise<number> {
  const answers = await loadAnswers();
  return answers ? planMistakes(answers).length : 0;
}
