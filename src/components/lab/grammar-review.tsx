"use client";

import { useState } from "react";
import { deleteGrammarVerdict, reviewGrammarVerdict } from "@/actions/grammar-ai";
import { Button } from "@/components/ui/button";
import { ANSWER_TONE } from "@/components/student/practice/answer-tone";
import { cn } from "@/lib/utils";

// Lista de revisión de los veredictos de la IA en gramática (/lab/gramatica/revision).

export type ReviewRow = {
  id: number;
  answer: string;
  correct: boolean;
  sameMeaning: boolean;
  explanation: string;
  suggested: string;
  status: string;
  seen: number;
  disputes: number;
  prompt: string;
  answers: string[];
  stale: boolean;
};

const STATUS: Record<string, string> = {
  ai: "Sin revisar",
  disputed: "Marcada por un alumno",
  confirmed: "Confirmada",
  corrected: "Corregida",
};

function verdictLabel(r: Pick<ReviewRow, "correct" | "sameMeaning">) {
  if (!r.correct) return { text: "Incorrecta", tone: ANSWER_TONE.wrong.surface };
  if (!r.sameMeaning) return { text: "Correcta, pero cambia el sentido", tone: ANSWER_TONE.partial.surface };
  return { text: "Correcta", tone: ANSWER_TONE.right.surface };
}

export function GrammarReview({ rows }: { rows: ReviewRow[] }) {
  const [list, setList] = useState(rows);
  if (!list.length) return <p className="text-muted-foreground">Todavía no hay frases revisadas por la IA.</p>;
  const save = (row: ReviewRow) => setList((l) => l.map((r) => (r.id === row.id ? row : r)));
  const remove = (id: number) => setList((l) => l.filter((r) => r.id !== id));
  return (
    <ul className="flex flex-col gap-3">
      {list.map((r) => (
        <Row key={r.id} row={r} onSaved={save} onDeleted={remove} />
      ))}
    </ul>
  );
}

function Row({ row, onSaved, onDeleted }: { row: ReviewRow; onSaved: (r: ReviewRow) => void; onDeleted: (id: number) => void }) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draft, setDraft] = useState(row);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const label = verdictLabel(row);

  const send = async (next: ReviewRow) => {
    setBusy(true);
    setError(false);
    const ok = await reviewGrammarVerdict(next.id, next).catch(() => false);
    setBusy(false);
    if (!ok) return setError(true);
    const changed = next.correct !== row.correct || next.sameMeaning !== row.sameMeaning || next.explanation.trim() !== row.explanation || next.suggested.trim() !== row.suggested;
    onSaved({ ...next, explanation: next.explanation.trim(), suggested: next.suggested.trim(), status: changed ? "corrected" : "confirmed" });
    setEditing(false);
  };

  return (
    <li className={cn("flex flex-col gap-2 rounded-xl border border-border bg-card p-4", row.stale && "opacity-60")}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm text-muted-foreground">
        <span>{row.prompt}</span>
        <span className="tabular-nums">
          Vista {row.seen} {row.seen === 1 ? "vez" : "veces"}
          {row.disputes > 0 && ` · ${row.disputes} en desacuerdo`}
        </span>
      </div>
      <p lang="zh-Hans" className="font-hanzi text-2xl">{row.answer}</p>
      {!editing ? (
        <>
          <p className={cn("rounded-lg border px-3 py-2 text-sm", label.tone)}>
            <strong>{label.text}.</strong> {row.explanation}
            {row.suggested && row.suggested !== row.answer && (
              <>
                {" "}
                <span className="text-muted-foreground">Sugerida: </span>
                <span lang="zh-Hans" className="font-hanzi">{row.suggested}</span>
              </>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-auto text-xs text-muted-foreground">
              {row.stale ? "La consigna cambió: ya no se usa" : STATUS[row.status] ?? row.status} · base: <span lang="zh-Hans">{row.answers.join(" / ")}</span>
            </span>
            {!row.stale && row.status !== "confirmed" && row.status !== "corrected" && (
              <Button size="sm" disabled={busy} onClick={() => void send(row)}>
                Confirmar
              </Button>
            )}
            {!row.stale && (
              <Button size="sm" variant="outline" disabled={busy} onClick={() => { setDraft(row); setEditing(true); }}>
                Corregir
              </Button>
            )}
            {/* Borrar pide confirmar en la misma fila (sin diálogos del navegador). */}
            {confirmDelete ? (
              <>
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    const ok = await deleteGrammarVerdict(row.id).catch(() => false);
                    setBusy(false);
                    if (ok) onDeleted(row.id);
                    else setError(true);
                  }}
                >
                  Sí, borrar
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>No</Button>
              </>
            ) : (
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirmDelete(true)}>
                Borrar
              </Button>
            )}
          </div>
        </>
      ) : (
        <form
          className="flex flex-col gap-3 text-sm"
          onSubmit={(e) => {
            e.preventDefault();
            void send(draft);
          }}
        >
          <label className="flex items-center gap-2">
            <input type="checkbox" className="size-5" checked={draft.correct} onChange={(e) => setDraft({ ...draft, correct: e.target.checked })} />
            Es chino correcto
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" className="size-5" checked={draft.sameMeaning} onChange={(e) => setDraft({ ...draft, sameMeaning: e.target.checked })} />
            Dice lo que pide la consigna
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-muted-foreground">Explicación para el alumno</span>
            <textarea
              required
              maxLength={600}
              rows={3}
              value={draft.explanation}
              onChange={(e) => setDraft({ ...draft, explanation: e.target.value })}
              className="rounded-lg border border-input bg-background px-3 py-2 text-base"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-muted-foreground">Forma sugerida (hanzi, opcional)</span>
            <input
              lang="zh-CN"
              maxLength={80}
              value={draft.suggested}
              onChange={(e) => setDraft({ ...draft, suggested: e.target.value })}
              className="h-11 rounded-lg border border-input bg-background px-3 font-hanzi text-lg"
            />
          </label>
          <div className="flex gap-2">
            <Button type="submit" disabled={busy}>Guardar</Button>
            <Button type="button" variant="ghost" onClick={() => setEditing(false)}>Cancelar</Button>
          </div>
        </form>
      )}
      {error && <p className="text-sm text-destructive">No se pudo guardar. Intenta de nuevo.</p>}
    </li>
  );
}
