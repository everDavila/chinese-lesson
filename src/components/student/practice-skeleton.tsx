import "./practice-hub.css";

// Esqueleto de «Practicar» mientras el servidor arma la página. Sin él, al volver de un
// ejercicio la pantalla queda en blanco y el toque parece no haber hecho nada.
export function PracticeSkeleton() {
  return (
    <main className="pra-page" aria-busy>
      <div className="pra">
        <div className="pra-top">
          <div className="pra-head"><div><span className="pra-wait h-4 w-24" /><span className="pra-wait mt-3 h-14 w-48" /></div><span className="pra-xm" /></div>
          <div className="pra-do"><span className="pra-go pra-wait" /></div>
        </div>
        <div className="pra-sheet">
          {[0, 1, 2, 3, 4].map((i) => <div key={i} className="pra-row"><div className="pra-side" /><div className="pra-cells">{[0, 1, 2].map((c) => <span key={c} className="pra-cell"><span className="pra-z" /></span>)}</div></div>)}
        </div>
      </div>
    </main>
  );
}
