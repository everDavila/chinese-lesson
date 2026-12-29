"use server";

import { recordAnswer } from "@/actions/answers";
import { markKnown, markStudied, recordPracticeEvent, type PracticeEventInput, type Skill } from "@/actions/student";
import type { AnswerInput } from "@/lib/answer-memory";
import type { Job, SendResult } from "@/lib/outbox-core";
import { createClient } from "@/lib/supabase/server";

export type KnownInput = { senseId: string; kind: "known" | "dismissed"; sessionId: string; skill: Skill };

/**
 * Guarda un envío de la cola del dispositivo. "held": no hay sesión, o es de otra cuenta; se queda en el
 * dispositivo hasta que entre su dueño. Cada acción valida lo suyo.
 */
export async function sendJob(job: Pick<Job, "id" | "kind" | "payload" | "createdAt" | "owner">): Promise<SendResult> {
  if (!job || typeof job !== "object") return false;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims.sub;
  if (!id || (job.owner && job.owner !== id)) return "held";
  if (!job.payload || typeof job.payload !== "object") return false;
  if (job.kind === "studied") return markStudied(job.payload as Parameters<typeof markStudied>[0]);
  if (job.kind === "answer") return recordAnswer(job.payload as AnswerInput, job.id, job.createdAt);
  if (job.kind === "known") {
    const { senseId, kind, sessionId, skill } = job.payload as KnownInput;
    return markKnown(senseId, kind, sessionId, skill, { eventId: job.id, at: job.createdAt });
  }
  return recordPracticeEvent({ ...(job.payload as PracticeEventInput), eventId: job.id, at: job.createdAt });
}
