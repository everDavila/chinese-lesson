import type { ReactNode } from "react";
import { DIMENSION_GRID_ES, DimensionGrid, darkPanel } from "./dimension-grid";
import { ExampleChar, StrokeIcon } from "./stroke-icons";
import { ToneCards } from "./tone-cards";

// Renderizador mínimo del markdown de los capítulos: títulos, citas, tablas,
// listas, párrafos, las líneas {{cuadricula-dimensiones}} (figura del Paso 0) y
// {{tonos}} (fichas de los tonos) y, en línea, negrita, cursiva, código y enlaces.
// Las tablas cuya primera columna es un carácter se muestran como fichas. Devuelve
// elementos de React (nada de HTML crudo). Los tramos en chino llevan
// lang="zh-Hans" y la fuente de hanzi.

const CJK = /([㐀-鿿豈-﫿]+)/g;

function cjk(text: string, key: string): ReactNode[] {
  return text.split(CJK).map((part, i) =>
    i % 2 === 1 ? <span key={`${key}-${i}`} lang="zh-Hans" className="font-hanzi">{part}</span> : part,
  );
}

function inline(text: string, key = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|`(.+?)`|\[(.+?)\]\((https?:\/\/.+?)\)|(?<![*\w])\*(?!\*)(.+?)\*(?![*\w])|\{\{trazo:([a-z]+)\}\}|\{\{ej:(.):(\d+)\}\}/gu;
  let last = 0;
  let n = 0;
  for (const m of text.matchAll(re)) {
    const at = m.index ?? 0;
    if (at > last) out.push(...cjk(text.slice(last, at), `${key}${n}t`));
    const k = `${key}${n++}`;
    if (m[1] !== undefined) out.push(<strong key={k}>{inline(m[1], k)}</strong>);
    else if (m[2] !== undefined) out.push(<code key={k} className="rounded-md border border-border bg-card px-1.5 font-display text-[1.05em] italic">{m[2]}</code>);
    else if (m[3] !== undefined) out.push(<a key={k} href={m[4]} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2">{m[3]}</a>);
    else if (m[6] !== undefined) out.push(<StrokeIcon key={k} name={m[6]} />);
    else if (m[7] !== undefined) out.push(<ExampleChar key={k} char={m[7]} index={Number(m[8])} />);
    else out.push(<em key={k}>{inline(m[5], k)}</em>);
    last = at + m[0].length;
  }
  if (last < text.length) out.push(...cjk(text.slice(last), `${key}end`));
  return out;
}

const isListLine = (l: string) => /^(\d+\.|-) /.test(l);

/** Texto plano de un título (sin marcas de markdown), para el índice y las anclas. */
const plain = (text: string) => text.replace(/\*\*|`|\{\{[^}]+\}\}/g, "").replace(/(?<![*\w])\*(?!\*)(.+?)\*(?![*\w])/g, "$1").trim();
const slugify = (text: string) =>
  plain(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "seccion";

/** Las secciones (`## `) de un capítulo, con el ancla que les pone `Markdown`. */
export function chapterSections(source: string): { id: string; title: string }[] {
  const seen = new Map<string, number>();
  return source.split(/\r?\n/).filter((l) => /^## /.test(l)).map((l) => {
    const title = plain(l.slice(3));
    const base = slugify(title);
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return { id: n > 1 ? `${base}-${n}` : base, title };
  });
}

/** Tabla de caracteres: la primera columna es un hanzi (o unos pocos) por fila. */
const HANZI_ONLY = /^[\u3400-\u9fff\uf900-\ufaff ]{1,7}$/;
const isHanziTable = (labels: string[], body: string[][]) =>
  labels.length >= 3 && body.length > 0 && body.every((r) => HANZI_ONLY.test(r[0] ?? ""));

export function Markdown({ source }: { source: string }) {
  const lines = source.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  const sections = chapterSections(source);
  let section = 0;
  let i = 0;
  let key = 0;
  while (i < lines.length) {
    const l = lines[i];
    const k = `b${key++}`;
    if (/^#{2,3} /.test(l)) {
      const level = l.match(/^#+/)![0].length;
      const text = l.replace(/^#+ /, "");
      if (level === 2) {
        const n = section++;
        blocks.push(
          <h2 key={k} id={sections[n]?.id} className="mt-10 flex scroll-mt-24 items-baseline gap-3 font-display text-2xl leading-tight font-semibold tracking-tight sm:mt-12 sm:text-[1.75rem]">
            <span aria-hidden className="-translate-y-1 font-sans text-sm font-medium text-[var(--a,var(--primary))] tabular-nums">{n + 1}</span>
            <span>{inline(text, k)}</span>
          </h2>,
        );
      } else blocks.push(<h3 key={k} className="mt-6 font-display text-xl font-semibold">{inline(text, k)}</h3>);
      i++;
    } else if (l.startsWith(">")) {
      const quote: string[] = [];
      while (lines[i]?.startsWith(">")) quote.push(lines[i++].replace(/^> ?/, ""));
      blocks.push(
        <blockquote key={k} className="rounded-lg border border-border border-l-4 border-l-primary bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
          {inline(quote.join(" "), k)}
        </blockquote>,
      );
    } else if (l.trim() === "{{cuadricula-dimensiones}}") {
      // La cuadrícula del Paso 0: en el celular una tabla se apilaba y perdía los dos ejes.
      blocks.push(
        <figure key={k} className={`${darkPanel} my-2 p-4 sm:p-5`}>
          <DimensionGrid labels={DIMENSION_GRID_ES} notes={DIMENSION_GRID_ES.notes} />
        </figure>,
      );
      i++;
    } else if (l.trim() === "{{tonos}}") {
      blocks.push(<ToneCards key={k} />);
      i++;
    } else if (l.startsWith("|")) {
      const rows: string[] = [];
      while (lines[i]?.startsWith("|")) rows.push(lines[i++]);
      const cells = (r: string) => r.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const [head, , ...body] = rows;
      const labels = cells(head);
      const bodyCells = body.map(cells);
      if (isHanziTable(labels, bodyCells)) {
        // Fichas: el carácter es el protagonista, grande; el resto, debajo.
        blocks.push(
          <ul key={k} className="not-prose grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
            {bodyCells.map((r, ri) => (
              <li key={ri} className="flex min-w-0 flex-col gap-1 rounded-2xl wrap-break-word border border-border bg-card p-3.5">
                <span lang="zh-Hans" className="font-hanzi text-4xl leading-tight sm:text-5xl">{r[0]}</span>
                {r.slice(1).map((c, j) => (
                  <span key={j} lang={HANZI_ONLY.test(c) ? "zh-Hans" : undefined} className={HANZI_ONLY.test(c) ? "font-hanzi text-2xl leading-tight text-muted-foreground" : j === 0 ? "font-display text-lg italic" : j === 1 ? "font-medium leading-snug" : "text-sm leading-snug text-muted-foreground"}>
                    <span className="sr-only">{labels[j + 1]}: </span>
                    {inline(c, `${k}r${ri}c${j}`)}
                  </span>
                ))}
              </li>
            ))}
          </ul>,
        );
        continue;
      }
      // Sin barra de desplazamiento: en pantallas anchas la tabla ajusta el
      // texto a varias líneas; en estrechas cada fila pasa a ser una tarjeta
      // con el nombre de la columna sobre cada dato.
      blocks.push(
        <div key={k} className="rounded-lg border border-border">
          <table className="w-full text-left text-sm max-sm:block">
            <thead className="bg-muted/60 max-sm:sr-only">
              <tr>{labels.map((c, j) => <th key={j} scope="col" className="px-3 py-2 font-medium">{inline(c, `${k}h${j}`)}</th>)}</tr>
            </thead>
            <tbody className="max-sm:block">
              {body.map((r, ri) => (
                <tr key={ri} className="border-t border-border align-top first:border-t-0 max-sm:block max-sm:space-y-2 max-sm:px-3 max-sm:py-3 sm:first:border-t">
                  {cells(r).map((c, j) => (
                    <td
                      key={j}
                      data-label={labels[j]}
                      className="px-3 py-2 max-sm:block max-sm:p-0 max-sm:before:mb-0.5 max-sm:before:block max-sm:before:text-xs max-sm:before:font-medium max-sm:before:text-muted-foreground max-sm:before:content-[attr(data-label)]"
                    >
                      {inline(c, `${k}r${ri}c${j}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else if (isListLine(l)) {
      const ordered = /^\d/.test(l);
      const items: string[] = [];
      while (lines[i] !== undefined && (isListLine(lines[i]) || /^ {2,}\S/.test(lines[i]))) {
        if (isListLine(lines[i])) items.push(lines[i].replace(/^(\d+\.|-) /, ""));
        else items[items.length - 1] += ` ${lines[i].trim()}`;
        i++;
      }
      const Tag = ordered ? "ol" : "ul";
      blocks.push(
        <Tag key={k} className={ordered ? "ml-6 list-decimal space-y-1" : "ml-6 list-disc space-y-1"}>
          {items.map((it, j) => <li key={j}>{inline(it, `${k}l${j}`)}</li>)}
        </Tag>,
      );
    } else if (l.trim() === "") {
      i++;
    } else {
      const para: string[] = [];
      while (lines[i] !== undefined && lines[i].trim() && !/^(#|>|\|)/.test(lines[i]) && !isListLine(lines[i])) para.push(lines[i++]);
      blocks.push(<p key={k}>{inline(para.join(" "), k)}</p>);
    }
  }
  return <div className="flex flex-col gap-4 text-[17px] leading-relaxed">{blocks}</div>;
}
