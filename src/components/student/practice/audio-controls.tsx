"use client";

import { useSyncExternalStore } from "react";
import { VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { stopChinese } from "@/lib/speech";
import { muteStore } from "../ficha-estudio";
import { prefsStore } from "../student-store";

// Controles de audio de las pantallas del alumno que hablan solas (Escuchar,
// Tonos, la ficha): «Auto» enciende o apaga la voz automática y la velocidad
// rota entre 0.6x, 0.8x y 1x. Los dos guardan su estado en los stores
// compartidos, así que valen igual en todas las pantallas.

const RATES = [0.6, 0.8, 1] as const;

/** Si la voz automática está silenciada (para decidir si hablar al entrar). */
export function useAutoMuted() {
  return useSyncExternalStore(muteStore.subscribe, muteStore.snapshot, muteStore.serverSnapshot);
}

export function AutoAudioToggle({ title = false }: { title?: boolean }) {
  const muted = useAutoMuted();
  const toggle = () => {
    if (!muted) stopChinese();
    muteStore.set(!muted);
  };
  return (
    <Button
      variant={muted ? "outline" : "secondary"}
      aria-pressed={!muted}
      aria-label={muted ? "Activar el audio automático" : "Silenciar el audio automático"}
      title={title ? (muted ? "Audio automático: apagado" : "Audio automático: encendido") : undefined}
      onClick={toggle}
    >
      {muted && <VolumeX />} Auto
    </Button>
  );
}

export function VoiceRateButton() {
  const prefs = useSyncExternalStore(prefsStore.subscribe, prefsStore.snapshot, prefsStore.serverSnapshot);
  const cycle = () => prefsStore.set({ ...prefs, audioRate: RATES[(RATES.indexOf(prefs.audioRate) + 1) % RATES.length] });
  return (
    <Button variant="outline" aria-label={`Velocidad de la voz: ${prefs.audioRate}. Cambiar`} onClick={cycle} className="tabular-nums">
      {prefs.audioRate}x
    </Button>
  );
}
