import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { AssembleLab } from "@/components/lab/assemble-lab";
import { LabHistory } from "@/components/lab/lab-history";
import { RADICALS } from "@/lib/radicals";
import { assembleChars, type RawEntry } from "@/lib/assemble";
import characters from "../../../../../data/characters.json";
import radicals from "../../../../../data/radicals.json";
import level1 from "../../../../../contenido/hsk3-level1.json";
import level2 from "../../../../../contenido/hsk3-level2.json";
import meanings1 from "../../../../../contenido/significados-hsk1-sin-curar.json";
import meanings2 from "../../../../../contenido/significados-hsk2-sin-curar.json";

// Piloto «Ensambla el hanzi»: se ve un carácter de HSK 1–2 y se arma con sus piezas
// (significado + sonido). No toca la base. La lógica vive en src/lib/assemble.ts; los
// datos, en data/characters.json (Make Me a Hanzi, LGPL-3.0-or-later). Los significados
// de los caracteres son del borrador sin curar de Gushi (CC BY-SA 4.0), como en Quiz y
// Cazador de tonos: se avisa en pantalla. Los de las piezas, de la tabla de radicales.
export const metadata: Metadata = {
  title: "Ensambla el hanzi · piloto · Renshi",
  robots: { index: false },
};

const first = (s: string | undefined) => s?.split(/[;；,，]/)[0].trim() || undefined;

function build() {
  const words = [...level1.words, ...level2.words];
  const wanted = [...new Set(words.flatMap((w) => [...w.hanzi]))];
  const all = [...meanings1.meanings, ...meanings2.meanings];
  const byWord = new Map(all.map((m) => [m.hanzi, first(m.meaningEs)]));

  // Significado de las piezas: los 214 radicales (y sus variantes: 讠 → «palabra») y, si no, el de una palabra de un solo carácter.
  const piece = new Map<string, string>();
  for (const r of radicals as { char: string; meaning: { es: string }; variants: string[] }[]) {
    const m = first(r.meaning.es);
    if (!m) continue;
    piece.set(r.char, m);
    for (const v of r.variants) if (!piece.has(v)) piece.set(v, m);
  }
  for (const [c, r] of Object.entries(RADICALS)) if (!piece.has(c)) piece.set(c, first(r.meaning) ?? r.meaning);

  const chars = assembleChars(
    characters as unknown as Record<string, RawEntry>,
    wanted,
    (c) => byWord.get(c),
    (c) => piece.get(c) ?? byWord.get(c),
  );
  return chars;
}

export default async function Page({ params }: PageProps<"/[locale]/lab/ensambla">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <AssembleLab chars={build()} />
      <LabHistory slug="ensambla" />
    </>
  );
}
