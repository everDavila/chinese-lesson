'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { Xiaomo } from './Xiaomo';
import { XiaomoExperience, type Decision, type ExperienceContext, type ExperienceEventId } from './experience';

// Un momento de Xiaomo en una pantalla real: pide el evento al motor de experiencia
// (frecuencia, prioridad, cooldown, movimiento reducido) y pinta lo que decida con el
// componente <Xiaomo>. Es decorativo (alt vacío): el texto de la pantalla ya dice todo.
// Reserva su alto desde el primer pintado, así no mueve nada ni desplaza el botón.
//
// El motor es uno por pestaña (módulo): el cooldown global de 15 s y «una vez» valen para
// toda la sesión, no para cada pantalla.
let engine: XiaomoExperience | null = null;
const shared = () => (engine ??= new XiaomoExperience({ now: () => Date.now() }));

export function XiaomoMoment({ event, scope = {}, size, role = 'student', objectiveResult, collapse = false, className }: {
  event: ExperienceEventId;
  /** Identificador de lo que ocurre. Si falta, cada montaje es una práctica (o tarjeta) nueva: la pantalla de resultados se monta una vez por práctica terminada. */
  scope?: Pick<ExperienceContext, 'cardId' | 'practiceId' | 'achievementId'>;
  /** Alto reservado y tamaño de la mascota. Por defecto, el del contrato. */
  size?: number;
  role?: 'student' | 'teacher';
  objectiveResult?: boolean;
  /** Si el motor decide no mostrarla (ya se mostró, contexto, etc.), no deja hueco. Por defecto reserva siempre su alto. */
  collapse?: boolean;
  className?: string;
}) {
  const [decision, setDecision] = useState<Decision | null>(null);
  const asked = useRef(false);
  useLayoutEffect(() => {
    // Una sola petición por montaje (el modo estricto repite los efectos y la segunda sería «repetición»).
    if (asked.current) return;
    asked.current = true;
    const x = shared();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setDecision(x.request(event, { role, reducedMotion: reduced, objectiveResult, practiceId: crypto.randomUUID(), cardId: crypto.randomUUID(), ...scope }));
    return () => x.dismiss();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al montar: el evento y su alcance no cambian durante la vida del componente
  }, []);

  if (collapse && decision && !decision.show) return null;
  const px = size ?? (decision?.show ? decision.size : 128);
  return (
    <div className={className} style={{ height: px, minHeight: px }} aria-hidden data-xiaomo-moment={decision?.show ? decision.event : 'none'}>
      {decision?.show && (
        <Xiaomo expression={decision.expression} animation={decision.animation} size={px} allowHeavy={decision.allowHeavy}
          maxDuration={decision.motionMaxMs || undefined} eager />
      )}
    </div>
  );
}
