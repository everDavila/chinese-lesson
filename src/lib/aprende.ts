import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

// «Aprende»: capítulos sobre cómo funciona la escritura china. El texto vive en
// contenido/etimologia/*.md (se edita ahí, no en el código). Solo en español
// por ahora; la interfaz sí cambia de idioma.

/** Dimensión del idioma que trabaja el capítulo (ver docs/DIMENSIONES-DEL-APRENDIZAJE.md). */
export type Dimension = "sound" | "read" | "write";

export type Chapter = {
  /** Para agrupar en «Lecturas». Sin dimensión: el Paso 0, que es el mapa de todas. */
  dimension?: Dimension;
  slug: string;
  file: string;
  minutes: number;
  /** Título de la colección del sistema que el capítulo propone practicar al final. */
  practiceTheme?: string;
  /** Piloto del laboratorio que el capítulo enlaza al final (`/lab/<slug>`). */
  labSlug?: string;
  /** «Primeros pasos» (pinyin y tonos) va aparte de los capítulos sobre la escritura. */
  group?: "start";
  /** Ejercicio que el capítulo propone al final (id de la URL de Practicar). */
  practiceExercise?: "estudiar" | "tonos" | "pinyin";
};

export const CHAPTERS: Chapter[] = [
  { slug: "seis-tipos", dimension: "read", file: "cap-01-los-seis-tipos.md", minutes: 4 },
  { slug: "pictogramas", dimension: "read", file: "cap-02-pictogramas.md", minutes: 3, practiceTheme: "Pictogramas" },
  { slug: "indicativos-compuestos", dimension: "read", file: "cap-03-indicativos-y-compuestos.md", minutes: 4 },
  { slug: "fonetico-semanticos", dimension: "read", file: "cap-04-fonetico-semanticos.md", minutes: 5 },
  { slug: "radicales", dimension: "read", file: "cap-05-radicales.md", minutes: 4, labSlug: "radicales" },
  { slug: "cambio-de-forma", dimension: "read", file: "cap-06-cambio-de-forma.md", minutes: 3 },
  { slug: "los-trazos", dimension: "write", file: "cap-07-los-trazos.md", minutes: 5 },
  { slug: "que-es-saber-chino", file: "paso-00-que-es-saber-chino.md", minutes: 3, group: "start" },
  { slug: "pinyin", dimension: "sound", file: "paso-01-pinyin.md", minutes: 5, group: "start", practiceExercise: "estudiar" },
  { slug: "tonos", dimension: "sound", file: "paso-02-tonos.md", minutes: 4, group: "start", practiceExercise: "tonos" },
];

/** Los capítulos de un grupo, en orden: «start» son los primeros pasos; el resto, la escritura. */
export const chaptersOf = (group: "start" | "writing") => CHAPTERS.filter((c) => (group === "start") === (c.group === "start"));

const DIR = path.join(process.cwd(), "contenido", "etimologia");

export function getChapter(slug: string): { chapter: Chapter; title: string; body: string } | null {
  const chapter = CHAPTERS.find((c) => c.slug === slug);
  if (!chapter) return null;
  const text = readFileSync(path.join(DIR, chapter.file), "utf8");
  const title = text.match(/^# (.+)$/m)?.[1] ?? slug;
  // El título va aparte, en la cabecera de la página.
  return { chapter, title, body: stripAuthorNotes(text.replace(/^# .+\r?\n/, "")) };
}

/**
 * Quita las notas de autor que el .md lleva para quien lo revisa y que el
 * alumno no debe ver: el blockquote «BORRADOR para revisar…» y la sección
 * «Pendiente de verificar antes de publicar» (hasta el siguiente `## `).
 */
export function stripAuthorNotes(body: string): string {
  return body
    .replace(/^> \*\*BORRADOR[^\n]*\r?\n(?:>[^\n]*\r?\n?)*/m, "")
    .replace(/^## Pendiente de verificar[^\n]*\r?\n[\s\S]*?(?=^## |(?![\s\S]))/m, "")
    .replace(/^\s+/, "");
}

export function listChapters(): { chapter: Chapter; title: string }[] {
  return CHAPTERS.flatMap((c) => {
    const found = getChapter(c.slug);
    return found ? [{ chapter: c, title: found.title }] : [];
  });
}

export type PictogramRow = {
  hanzi: string;
  pinyin: string;
  nivelMinimoHSK3: number;
  esPalabraSola: boolean;
  clasificacion: "claro" | "dudoso" | "descartar";
  nota: string;
  pistaDatasetEn: string;
};
export type PictogramList = { metadata: { descripcion: string; total: number; porClasificacion: Record<string, number> }; caracteres: PictogramRow[] };

export function getPictogramList(): PictogramList {
  return JSON.parse(readFileSync(path.join(DIR, "pictogramas-hsk1-3.json"), "utf8")) as PictogramList;
}
