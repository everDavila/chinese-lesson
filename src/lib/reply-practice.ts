import data from "../../contenido/dialogos/muestra.json" with { type: "json" };
import { REPLY_SIZE, replyItem, type Dialogue, type Turn } from "./dialogue.ts";
import { shuffled } from "./pairing.ts";

// «Responde» en Practicar: qué conversaciones tocan. Solo las que revisó una persona que sepa bien chino: los borradores
// se quedan en /lab/responde. No parte de palabras del alumno ni toca su repaso. Lógica pura, para el servidor:
// trae todos los diálogos.

export const reviewedDialogues = (all: readonly Dialogue[] = data.dialogues): Dialogue[] => all.filter((d) => d.status === "reviewed");

/** Los niveles que ya se pueden practicar y cuántas conversaciones tienen. Vacío: «Responde» no sale en Practicar. */
export function replyLevels(all?: readonly Dialogue[]): { level: number; count: number }[] {
  const counts = new Map<number, number>();
  for (const d of reviewedDialogues(all)) counts.set(d.level, (counts.get(d.level) ?? 0) + 1);
  return [...counts].map(([level, count]) => ({ level, count })).sort((a, b) => a.level - b.level);
}

export type PastReply = { item: string | null; hit: boolean; at: string };

/** La tanda: primero las que no terminó nunca, luego las que falló la última vez y, al final, las que ya le salieron, de la más antigua a la más nueva. */
export function pickDialogues(pool: readonly Dialogue[], past: readonly PastReply[], size = REPLY_SIZE): Dialogue[] {
  const last = new Map<string, PastReply>();
  for (const a of past) if (a.item && (last.get(a.item)?.at ?? "") < a.at) last.set(a.item, a);
  return pool
    .map((dialogue, order) => {
      const turns = dialogue.turns.map((_, n) => last.get(replyItem(dialogue.id, n)));
      const rank = turns.some((t) => !t) ? 0 : turns.some((t) => !t!.hit) ? 1 : 2;
      return { dialogue, order, rank, at: turns.reduce((max, t) => (t && t.at > max ? t.at : max), "") };
    })
    .sort((a, b) => a.rank - b.rank || a.at.localeCompare(b.at) || a.order - b.order)
    .slice(0, size)
    .map((x) => x.dialogue);
}

/** Las respuestas en otro orden, para no acertar de memoria por el sitio. */
export const shuffleReplies = (dialogue: Dialogue, rng: () => number): Dialogue => ({
  ...dialogue,
  turns: dialogue.turns.map((turn): Turn => {
    const options = shuffled(turn.options, rng);
    return { ...turn, options, answer: options.indexOf(turn.options[turn.answer]) };
  }),
});
