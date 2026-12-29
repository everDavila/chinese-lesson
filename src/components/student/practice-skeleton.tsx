// Esqueleto de «Practicar» mientras el servidor arma la página. Sin él, al volver de un
// ejercicio la pantalla queda en blanco y el toque parece no haber hecho nada.
export function PracticeSkeleton() {
  const block = "animate-pulse rounded-2xl bg-muted";
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 pt-8 sm:px-6" aria-busy>
      <div className="space-y-2">
        <div className={`${block} h-9 w-48`} />
        <div className={`${block} h-5 w-72 max-w-full`} />
      </div>
      <div className={`${block} h-56`} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className={`${block} h-24`} />
        <div className={`${block} h-24`} />
        <div className={`${block} h-24`} />
        <div className={`${block} h-24`} />
      </div>
    </main>
  );
}
