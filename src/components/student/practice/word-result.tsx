import { Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { speakChinese } from "@/lib/speech";

// Piezas de la tarjeta, el panel y la cabecera que repetían los ejercicios.

/**
 * Volver a oír la respuesta, ya corregida: botón redondo en la esquina de la tarjeta
 * (la tarjeta debe ser `relative`). El audio llega como confirmación, nunca antes de elegir.
 */
export function ReplayButton({ text, label }: { text: string; label: string }) {
  return (
    <Button size="icon-lg" className="absolute right-2 bottom-2 rounded-full" aria-label={label} onClick={() => speakChinese(text)}>
      <Volume2 aria-hidden />
    </Button>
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
