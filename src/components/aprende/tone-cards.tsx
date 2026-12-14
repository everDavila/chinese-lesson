// Los cinco tonos como «dibujos de la voz»: la curva sobre cinco líneas, la sílaba
// ma con su carácter y cómo suena. Mismos colores de tono que el resto de la app.
// Texto del capítulo «Los cuatro tonos» (contenido/etimologia/paso-02-tonos.md).

const TONES = [
  { n: "1.º tono", py: "mā", hz: "妈", es: "mamá", how: "Alto y llano, como sostener una nota.", color: "var(--tone-1)", d: "M10 12 L150 12" },
  { n: "2.º tono", py: "má", hz: "麻", es: "cáñamo", how: "Sube, como al preguntar «¿sí?».", color: "var(--tone-2)", d: "M10 40 L150 10" },
  { n: "3.º tono", py: "mǎ", hz: "马", es: "caballo", how: "Baja y vuelve a subir, como dudando.", color: "var(--tone-3)", d: "M10 26 Q60 62 100 50 T150 16" },
  { n: "4.º tono", py: "mà", hz: "骂", es: "regañar", how: "Cae de golpe, como una orden: «¡ya!».", color: "var(--tone-4)", d: "M10 8 L150 52" },
  { n: "neutro", py: "ma", hz: "吗", es: "partícula de pregunta", how: "Corto y ligero, sin marca.", color: "var(--muted-foreground)", d: "" },
];

export function ToneCards() {
  return (
    <ul className="my-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
      {TONES.map((t) => (
        <li key={t.n} className="flex flex-col gap-1.5 rounded-2xl border border-t-4 border-border bg-card p-3.5" style={{ borderTopColor: t.color }}>
          <svg viewBox="0 0 160 60" preserveAspectRatio="none" aria-hidden className="h-14 w-full">
            <g className="stroke-border" strokeWidth="1">
              {[6, 18, 30, 42, 54].map((y) => <line key={y} x1="0" x2="160" y1={y} y2={y} vectorEffect="non-scaling-stroke" />)}
            </g>
            {t.d
              ? <path d={t.d} fill="none" stroke={t.color} strokeWidth="5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              : <circle cx="80" cy="38" r="5" fill={t.color} />}
          </svg>
          <span className="text-xs text-muted-foreground">{t.n}</span>
          <span className="flex items-baseline gap-2 font-display text-3xl font-semibold" style={{ color: t.color }}>
            {t.py}
            <span lang="zh-Hans" className="font-hanzi text-2xl text-foreground">{t.hz}</span>
          </span>
          <span className="text-sm leading-snug">{t.how}</span>
          <span className="text-xs text-muted-foreground">{t.es}</span>
        </li>
      ))}
    </ul>
  );
}
