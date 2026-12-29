"use client";

import { useEffect, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Flag, X } from "lucide-react";
import { reportContent, type ReportResult } from "@/actions/report";
import { Button } from "@/components/ui/button";
import { REPORT_LIMITS, reasonOptions, type ReportReason, type ReportTarget } from "@/lib/content-report";
import { cn } from "@/lib/utils";

// «Reportar» (design/practicar/DIRECCION-VISUAL.md, panel de abajo): solo el icono de bandera en
// el panel de resultado, también al acertar. Abre «¿Qué está mal?» con cuatro motivos y un
// comentario opcional. Nunca bloquea la práctica ni avanza solo: al enviar dice «Gracias, lo
// revisamos» y se cierra. Sin sesión (banco de pruebas del laboratorio) el diálogo se ve, pero
// Enviar queda desactivado y dice por qué. Texto en español mientras Practicar sea piloto.

const ERROR: Partial<Record<ReportResult, string>> = {
  signin: "Entra con tu cuenta para reportar.",
  limit: "Ya mandaste muchos reportes hoy. Gracias; prueba de nuevo mañana.",
  invalid: "No se pudo enviar. Intenta de nuevo.",
  error: "No se pudo enviar. Intenta de nuevo.",
};

/** Lo que tarda en cerrarse solo tras «Gracias, lo revisamos». */
const THANKS_MS = 1600;

export function ReportButton({ target, signedIn, className }: { target: ReportTarget; signedIn: boolean; className?: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Enviado: la bandera queda rellena y, si se vuelve a abrir, solo da las gracias.
  const [sent, setSent] = useState(false);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(() => {
      setOpen(false);
      setClosing(false);
    }, THANKS_MS);
    return () => clearTimeout(timer);
  }, [closing]);

  const send = async () => {
    if (!reason || busy || !signedIn) return;
    setBusy(true);
    setError(null);
    const result = await reportContent({ ...target, reason, comment }).catch((): ReportResult => "error");
    setBusy(false);
    if (result !== "ok") return setError(ERROR[result] ?? ERROR.error!);
    setSent(true);
    setClosing(true);
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        render={
          <Button
            variant="ghost"
            size="icon-lg"
            aria-label={sent ? "Reportado. Gracias" : target.exercise === "preguntar" ? "Reportar esta respuesta" : "Reportar un problema con esta pregunta"}
            className={cn("size-11 shrink-0 rounded-full text-muted-foreground hover:text-foreground", className)}
          />
        }
      >
        <Flag aria-hidden className={cn("size-5", sent && "fill-current")} />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Popup
          data-testid="report-dialog"
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col rounded-t-2xl border border-border bg-background text-foreground shadow-xl outline-none sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[min(28rem,calc(100vw-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl"
        >
          <header className="flex items-center justify-between gap-3 py-2 pr-2 pl-5">
            <Dialog.Title className="text-lg font-semibold">¿Qué está mal?</Dialog.Title>
            <Dialog.Close aria-label="Cerrar" className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
              <X aria-hidden className="size-5" />
            </Dialog.Close>
          </header>
          {sent ? (
            <div className="flex flex-col gap-4 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              <p role="status" className="text-base">Gracias, lo revisamos.</p>
              {!closing && (
                <Dialog.Close render={<Button size="lg" variant="outline" />}>Cerrar</Dialog.Close>
              )}
            </div>
          ) : (
            <form
              className="flex min-h-0 flex-col gap-4 overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              <fieldset className="flex flex-col gap-2">
                <legend className="sr-only">Motivo</legend>
                {reasonOptions(target.exercise).map(({ reason: r, label }) => (
                  <label
                    key={r}
                    className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-border bg-card px-4 py-2 has-checked:border-primary has-checked:bg-primary/10 has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
                  >
                    <input type="radio" name="report-reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="size-5 accent-primary" />
                    <span>{label}</span>
                  </label>
                ))}
              </fieldset>
              <label className="flex flex-col gap-1">
                <span className="text-sm text-muted-foreground">Cuéntanos más (opcional)</span>
                <textarea
                  value={comment}
                  maxLength={REPORT_LIMITS.comment}
                  rows={3}
                  onChange={(e) => setComment(e.target.value)}
                  className="rounded-xl border border-input bg-card px-3 py-2 text-base focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                />
              </label>
              {!signedIn && <p className="text-sm text-muted-foreground">Entra con tu cuenta para reportar.</p>}
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <div className="flex gap-2">
                <Dialog.Close render={<Button type="button" variant="ghost" size="lg" />}>Cancelar</Dialog.Close>
                <Button type="submit" size="lg" className="flex-1" disabled={!signedIn || !reason || busy}>
                  {busy ? "Enviando…" : "Enviar"}
                </Button>
              </div>
            </form>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
