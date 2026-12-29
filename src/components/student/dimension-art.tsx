import type { DimensionKey } from "@/lib/practice-dimensions";

// Ilustración pequeña de cada dimensión de «Practicar»: dos cartas, una onda de
// sonido, las cuatro curvas de tono, una celda de trazo y tres fichas de frase.
// SVG con `currentColor` (el pigmento de la tarjeta); decorativas, sin texto accesible.
const HANZI = { fontFamily: "var(--font-hanzi)" } as const;

export function DimensionArt({ dimension, className }: { dimension: DimensionKey; className?: string }) {
  const common = { "aria-hidden": true, focusable: false, className } as const;
  switch (dimension) {
    case "voc":
      return (
        <svg viewBox="0 0 64 56" {...common}>
          <rect x="6" y="10" width="34" height="38" rx="6" transform="rotate(-12 23 29)" fill="currentColor" opacity="0.35" />
          <rect x="22" y="6" width="34" height="38" rx="6" transform="rotate(8 39 25)" fill="currentColor" />
          <text x="39" y="34" textAnchor="middle" fontSize="22" transform="rotate(8 39 25)" fill="var(--card)" style={HANZI}>词</text>
        </svg>
      );
    case "aud":
      return (
        <svg viewBox="0 0 63 56" {...common}>
          {[14, 26, 40, 56, 34, 48, 26, 38, 18].map((h, i) => (
            <rect key={i} x={i * 7} y={(56 - h) / 2} width="4" height={h} rx="2" fill="currentColor" />
          ))}
        </svg>
      );
    case "fon":
      return (
        <svg viewBox="0 0 88 40" {...common} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 12H18" />
          <path d="M26 32L42 10" />
          <path d="M48 10L56 30L64 10" />
          <path d="M70 10L86 32" />
        </svg>
      );
    case "esc":
      return (
        <svg viewBox="0 0 56 56" {...common}>
          <rect x="2" y="2" width="52" height="52" rx="4" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.7" />
          <path d="M28 2V54M2 28H54" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" opacity="0.5" />
          <text x="28" y="42" textAnchor="middle" fontSize="38" fill="currentColor" style={HANZI}>永</text>
        </svg>
      );
    case "ctx":
      return (
        <svg viewBox="0 0 96 28" {...common}>
          {[{ x: 0, w: 28, t: "我" }, { x: 34, w: 28, t: "学" }, { x: 68, w: 28, t: "中" }].map((f) => (
            <g key={f.t}>
              <rect x={f.x} y="0" width={f.w} height="28" rx="7" fill="currentColor" opacity="0.28" />
              <text x={f.x + f.w / 2} y="21" textAnchor="middle" fontSize="17" fill="currentColor" style={HANZI}>{f.t}</text>
            </g>
          ))}
        </svg>
      );
  }
}
