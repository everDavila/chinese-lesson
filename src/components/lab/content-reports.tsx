"use client";

import { useState } from "react";
import { resolveContentReport } from "@/actions/report";
import { Button } from "@/components/ui/button";
import { ANSWER_TONE } from "@/components/student/practice/answer-tone";
import { REPORT_EXERCISE_LABEL, reasonOptions, type ReportExercise } from "@/lib/content-report";
import { cn } from "@/lib/utils";

// Lista de reportes pendientes de las prácticas (/lab/reportes). Mismo patrón que la revisión de
// gramática (grammar-review.tsx): una tarjeta por reporte y un botón que lo saca de la lista.

export type ContentReportRow = {
  id: number;
  exercise: string;
  itemId: string;
  question: string;
  expected: string;
  answer: string;
  correct: boolean;
  reason: string;
  comment: string;
  createdAt: string;
};

const DATE = new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Lima" });

export function ContentReports({ rows }: { rows: ContentReportRow[] }) {
  const [list, setList] = useState(rows);
  if (!list.length) return <p className="text-muted-foreground">No hay reportes pendientes.</p>;
  return (
    <ul className="flex flex-col gap-3">
      {list.map((r) => (
        <Row key={r.id} row={r} onResolved={() => setList((l) => l.filter((x) => x.id !== r.id))} />
      ))}
    </ul>
  );
}

function Row({ row, onResolved }: { row: ContentReportRow; onResolved: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const tone = ANSWER_TONE[row.correct ? "right" : "wrong"];
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm text-muted-foreground">
        <span>
          {REPORT_EXERCISE_LABEL[row.exercise as ReportExercise] ?? row.exercise} · <span className="font-mono text-xs">{row.itemId}</span>
        </span>
        <time dateTime={row.createdAt}>{DATE.format(new Date(row.createdAt))}</time>
      </div>
      <p className="font-medium">{reasonOptions(row.exercise as ReportExercise).find((o) => o.reason === row.reason)?.label ?? row.reason}</p>
      <p className="text-lg">{row.question}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted-foreground">{row.exercise === "preguntar" ? "La IA dijo" : "Correcta"}</dt>
        <dd>{row.expected || "—"}</dd>
        {row.exercise !== "preguntar" && (
          <>
            <dt className="text-muted-foreground">Respondió</dt>
            <dd>
              <span className={cn("rounded px-1.5 py-0.5", tone.surface)}>{row.answer || "—"}</span> <span className="text-muted-foreground">({row.correct ? "acertó" : "falló"})</span>
            </dd>
          </>
        )}
      </dl>
      {row.comment && <p className="rounded-lg border border-border bg-background px-3 py-2 text-sm whitespace-pre-line">{row.comment}</p>}
      <div className="flex items-center justify-end gap-2">
        {error && <p className="mr-auto text-sm text-destructive">No se pudo guardar. Intenta de nuevo.</p>}
        <Button
          size="sm"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError(false);
            const ok = await resolveContentReport(row.id).catch(() => false);
            setBusy(false);
            if (ok) onResolved();
            else setError(true);
          }}
        >
          Resuelto
        </Button>
      </div>
    </li>
  );
}
