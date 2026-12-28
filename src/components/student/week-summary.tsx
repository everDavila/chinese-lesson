import { getFormatter } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { StruggleView } from "@/lib/student-struggles";
import type { WeekView } from "@/lib/student-week";
import { cn } from "@/lib/utils";
import { MIN_DAYS, totalText } from "@/lib/weekly-summary";
import { splitHanzi } from "@/lib/split-hanzi";

// Pantalla del «Resumen semanal» (BRIEF-RESUMEN-SEMANAL.md). Cada frase sale de una cifra; sin nada que
// decir, el bloque no aparece. Un solo botón al final.

function Mixed({ text }: { text: string }) {
  return splitHanzi(text).map((p, i) => (p.zh ? <span key={i} lang="zh-Hans" className="font-hanzi">{p.text}</span> : p.text));
}

const nameOf = (s: StruggleView) =>
  s.type === "grammar" ? (s.pointTitle ?? "")
  : s.type === "tones" && s.tones ? `Tonos ${s.tones[0]} y ${s.tones[1]}`
  : s.words.slice(0, s.type === "pair" ? 2 : 1).map((w) => w.hanzi).join(" y ");

const detailOf = (s: StruggleView) => (s.type === "pair" || s.type === "word" ? s.words.map((w) => `${w.pinyin}, ${w.meaningEs}`).join(" · ") : "");
const times = (n: number) => `${n} ${n === 1 ? "vez" : "veces"}`;

function next(week: WeekView): { title: string; text: string; href: string; label: string } | null {
  if (!week.due) return null;
  const { count, ids } = week.due;
  const some = Math.min(count, 10);
  const words = (n: number) => `${n} ${n === 1 ? "palabra" : "palabras"}`;
  const review = { href: ids.length ? `/estudiante?repaso=estas&palabras=${ids.join(",")}&ejercicio=tarjeta` : "/estudiante", label: `Repasar ${words(some)}` };
  if (week.activeDays < MIN_DAYS) {
    return count
      ? { title: "Retoma con algo corto", text: `Hay ${words(count)} por repasar.${count > 10 ? " Con 10 basta para volver." : ""}`, ...review }
      : { title: "Retoma con algo corto", text: "No tienes repasos pendientes. Elige una práctica de cinco minutos.", href: "/estudiante", label: "Elegir una práctica" };
  }
  const top = week.still[0];
  const title = "Empieza la semana por aquí";
  if (top) {
    const name = nameOf(top);
    return {
      title,
      text: `Es lo que más fallaste: ${name[0].toLocaleLowerCase("es") + name.slice(1)}.${count ? ` También tienes ${words(count)} por repasar.` : ""}`,
      href: top.href,
      label: top.type === "grammar" ? "Practicar gramática" : `Practicar ${top.type === "tones" ? name.toLocaleLowerCase("es") : name}`,
    };
  }
  return count ? { title, text: `Tienes ${words(count)} por repasar.`, ...review } : { title, text: "Estás al día con tus repasos: buen momento para palabras nuevas.", href: "/estudiante", label: "Elegir una práctica" };
}

export async function WeekSummary({ week, path }: { week: WeekView; path: string }) {
  const format = await getFormatter();
  const date = (day: string, opts: { weekday?: "long" | "narrow"; day?: "numeric"; month?: "long" }) => format.dateTime(new Date(`${day}T12:00:00Z`), { ...opts, timeZone: "UTC" });
  const long = (day: string) => date(day, { day: "numeric", month: "long" });
  const enough = week.activeDays >= MIN_DAYS;
  const go = next(week);
  // Con piso: sin él, un día de 1 minuto llenaría la gráfica.
  const max = Math.max(...week.days.map((d) => d.minutes), 20);
  const shift = (days: number) => new Date(Date.parse(`${week.start}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
  const link = cn(buttonVariants({ variant: "ghost" }), "min-h-11 px-3");

  return (
    <div className="flex flex-col gap-7">
      <header>
        <h1 className="font-display text-3xl font-semibold">
          {week.activeDays === 0 ? "Esa semana no hay práctica guardada" : `Practicaste ${week.activeDays} ${week.activeDays === 1 ? "día" : "días"}`}
        </h1>
        <p className="mt-1 text-muted-foreground">Del {week.start.slice(0, 7) === week.end.slice(0, 7) ? date(week.start, { day: "numeric" }) : long(week.start)} al {long(week.end)}</p>
        {(week.hasPrevious || week.hasNext) && (
          <nav aria-label="Otras semanas" className="-mx-3 mt-1 flex justify-between">
            {week.hasPrevious ? <Link href={`${path}?semana=${shift(-7)}`} className={link}>Semana anterior</Link> : <span />}
            {week.hasNext && <Link href={`${path}?semana=${shift(7)}`} className={link}>Semana siguiente</Link>}
          </nav>
        )}
      </header>

      {week.activeDays > 0 && (
        <section aria-label="Tiempo de práctica">
          <ol className="flex gap-2">
            {week.days.map((d) => (
              <li key={d.day} className="flex min-w-0 flex-1 flex-col text-center text-sm text-muted-foreground tabular-nums">
                <span className="flex h-28 flex-col justify-end">
                  {d.minutes > 0 && <span aria-hidden>{d.minutes}</span>}
                  <span aria-hidden className={cn("block rounded-t-sm", d.minutes ? "bg-primary" : "bg-border")} style={{ height: d.minutes ? `${Math.max((d.minutes / max) * 80, 4)}%` : "3px" }} />
                </span>
                <span aria-hidden className="mt-1">{date(d.day, { weekday: "narrow" })}</span>
                <span className="sr-only">{date(d.day, { weekday: "long" })}: {d.minutes} min</span>
              </li>
            ))}
          </ol>
          <p className="mt-3">{totalText(week)}</p>
        </section>
      )}

      {enough && (week.newWords > 0 || week.nowKnown > 0) && (
        <dl className="grid grid-cols-2 gap-4">
          {([[week.newWords, week.newWords === 1 ? "palabra nueva" : "palabras nuevas"], [week.nowKnown, week.nowKnown === 1 ? "palabra que ahora sí recuerdas" : "palabras que ahora sí recuerdas"]] as const).map(([n, label]) => (
            <div key={label} className="flex flex-col-reverse justify-end">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="font-display text-4xl font-semibold tabular-nums">{n}</dd>
            </div>
          ))}
        </dl>
      )}

      {week.activeDays > 0 && !enough && <p>Con tan poco no se puede decir qué te cuesta. Con dos días de práctica, sí.</p>}

      {week.beaten.length > 0 && (
        <section aria-labelledby="week-beaten">
          <h2 id="week-beaten" className="text-lg font-semibold">Ya no te cuesta</h2>
          <ul className="mt-1 flex flex-col gap-2">
            {week.beaten.map((s) => (
              <li key={s.key}><strong className="text-lg font-medium"><Mixed text={nameOf(s)} /></strong><br />Lo habías fallado {times(s.misses)}; las últimas 3 salieron bien.</li>
            ))}
          </ul>
        </section>
      )}

      {enough && (
        <section aria-labelledby="week-still">
          <h2 id="week-still" className="text-lg font-semibold">Te sigue costando</h2>
          {week.still.length ? (
            <ul className="mt-2 divide-y divide-border border-y border-border">
              {week.still.map((s) => (
                <li key={s.key} className="py-3">
                  <p className="text-lg font-medium"><Mixed text={nameOf(s)} /></p>
                  {detailOf(s) && <p className="text-sm">{detailOf(s)}</p>}
                  <p className="text-sm text-muted-foreground tabular-nums">Fallaste {s.misses} de {s.attempts} en los últimos dos meses</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-muted-foreground">Nada se repite lo bastante todavía. Aparece aquí lo que falles 3 veces en días distintos.</p>
          )}
        </section>
      )}

      {go && (
        <section aria-labelledby="week-next" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
          <h2 id="week-next" className="text-lg font-semibold">{go.title}</h2>
          <p><Mixed text={go.text} /></p>
          <Link href={go.href} className={cn(buttonVariants({ size: "lg" }), "h-12 text-base")}><span><Mixed text={go.label} /></span></Link>
        </section>
      )}
    </div>
  );
}
