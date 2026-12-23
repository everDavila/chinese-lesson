import { Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { speakChinese } from "@/lib/speech";
import { ToneText } from "../tone-text";

// Piezas del panel de resultado y de la cabecera que repetían los ejercicios.

/** La palabra corregida: hanzi, pinyin coloreado, significado y, si se pide, un botón para oírla. */
export function WordResult({
  hanzi,
  pinyin,
  meaning,
  speak,
}: {
  hanzi: string;
  pinyin: string;
  meaning?: string;
  /** Qué suena y cómo se llama el botón («Oír la palabra», «Oír la frase»). */
  speak?: { text: string; label: string };
}) {
  return (
    <>
      <p lang="zh-Hans" className="font-hanzi text-3xl">{hanzi}</p>
      <ToneText pinyin={pinyin} colored className="text-xl" />
      {meaning && <p className="text-sm text-muted-foreground">{meaning}</p>}
      {speak && (
        <Button variant="outline" className="mt-2" onClick={() => speakChinese(speak.text)}>
          <Volume2 aria-hidden /> {speak.label}
        </Button>
      )}
    </>
  );
}

/** Aviso de que lo fallado vuelve al final de la sesión. */
export function RetryNote({ children = "Esta vuelve al final." }: { children?: React.ReactNode }) {
  return <p className="mt-1 text-sm text-muted-foreground">{children}</p>;
}

/** Mostrar u ocultar el pinyin de las opciones. */
export function PinyinToggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <Button variant={on ? "secondary" : "outline"} aria-pressed={on} onClick={() => onChange(!on)}>
      Pinyin
    </Button>
  );
}
