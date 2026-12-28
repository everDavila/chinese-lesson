import { Suspense } from "react";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { AskWord } from "@/components/student/ask-word";
import { ToneText } from "@/components/student/tone-text";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { wordByOrder, wordsByHanzi } from "@/lib/word-question-data";

// Piloto de «Preguntar en la ficha» (BRIEF-PREGUNTAR-IA.md): una ficha sencilla y, al pie, la caja para
// preguntar. ?n= es el número en el temario; ?palabra= busca por hanzi. La ficha real no se toca.
export const metadata: Metadata = {
  title: "Preguntar en la ficha · piloto · Renshi",
  robots: { index: false },
};

const PATH = "/lab/preguntar-en-la-ficha";
/** Palabras que suelen dar dudas: 了 过 会 二 还是 离 比 把 才 就. */
const USUAL = [108, 351, 82, 49, 352, 389, 309, 506, 544, 376];

export default async function Page({ params, searchParams }: PageProps<"/[locale]/lab/preguntar-en-la-ficha">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <Suspense fallback={<main className="flex-1" aria-busy />}>
        <Lab searchParams={searchParams} />
      </Suspense>
      <LabHistory slug="preguntar-en-la-ficha" />
    </>
  );
}

async function Lab({ searchParams }: { searchParams: PageProps<"/[locale]/lab/preguntar-en-la-ficha">["searchParams"] }) {
  const { n, palabra } = await searchParams;
  const typed = typeof palabra === "string" ? palabra.trim().slice(0, 20) : "";
  const found = typed ? wordsByHanzi(typed) : [];
  const word = found[0] ?? wordByOrder(typeof n === "string" ? Number(n) : USUAL[0]) ?? wordByOrder(USUAL[0])!;
  const homographs = wordsByHanzi(word.hanzi);
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims.sub);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 pt-4 pb-10 sm:px-6">
      <h1 className="sr-only">Preguntar en la ficha, piloto</h1>
      <div className="flex flex-col gap-3">
        <nav aria-label="Palabras que suelen dar dudas" className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {USUAL.map((order) => {
            const w = wordByOrder(order)!;
            return (
              <Link key={order} href={`${PATH}?n=${order}`} lang="zh-Hans" aria-current={order === word.order ? "page" : undefined} className={cn(buttonVariants({ variant: order === word.order ? "secondary" : "outline" }), "min-h-11 min-w-11 shrink-0 font-hanzi text-lg")}>
                {w.hanzi}
              </Link>
            );
          })}
        </nav>
        <form className="flex gap-2">
          <label htmlFor="other-word" className="sr-only">Otra palabra de HSK 1 a 3, en caracteres</label>
          <input id="other-word" name="palabra" lang="zh-Hans" autoComplete="off" maxLength={20} placeholder="Otra palabra, en caracteres" className="min-h-11 min-w-0 flex-1 rounded-xl border border-input bg-card px-4 text-base focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none" />
          <Button type="submit" variant="outline" className="min-h-11 px-4">Ver</Button>
        </form>
        {typed && !found.length && <p role="alert" className="text-sm text-destructive">«{typed}» no está entre las 1000 palabras de HSK 1 a 3. Escríbela en caracteres simplificados.</p>}
      </div>

      <article className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-5">
        <header className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <p lang="zh-Hans" className="font-hanzi text-5xl">{word.hanzi}</p>
          <div>
            <ToneText pinyin={word.pinyin} colored className="text-lg" />
            <p className="text-muted-foreground">{word.meaning} · HSK {word.level}</p>
          </div>
        </header>
        {homographs.length > 1 && (
          <nav aria-label="Otras palabras que se escriben igual" className="flex flex-wrap gap-2">
            {homographs.map((w) => (
              <Link key={w.order} href={`${PATH}?n=${w.order}`} aria-current={w.order === word.order ? "page" : undefined} className={cn(buttonVariants({ variant: w.order === word.order ? "secondary" : "outline" }), "h-auto min-h-11 max-w-full py-2 text-left whitespace-normal")}>
                {w.pinyin} · {w.meaning}
              </Link>
            ))}
          </nav>
        )}
        <ul className="flex flex-col gap-3" aria-label="Frases de la ficha">
          {word.sentences.map((s) => (
            <li key={s.zh}>
              <p lang="zh-Hans" className="font-hanzi text-xl">{s.zh}</p>
              <p className="text-sm text-muted-foreground">{s.es}</p>
            </li>
          ))}
        </ul>
        <AskWord key={word.order} order={word.order} hanzi={word.hanzi} signedIn={signedIn} />
      </article>
    </main>
  );
}
