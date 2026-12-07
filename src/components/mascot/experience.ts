// Reglas de experiencia de Xiaomo (pack v0.9): qué evento muestra a Xiaomo, con qué
// pose, movimiento y mensaje, y cuándo NO debe aparecer. Es lógica pura (sin React ni
// reloj propio): quien la use inyecta el reloj y la persistencia, y pinta con el
// componente real <Xiaomo>. No crea eventos de la aplicación: solo decide sobre los
// que una pantalla le pide.
//
// Fuente de verdad: el contrato de diseño design/xiaomo/experience/xiaomo-behaviors.json
// (eventos y reglas) se importa tal cual, sin copia. Los textos viven en messages/*.json
// (namespace XiaomoExperience). La frase corta en chino (hanzi + pinyin) no depende del
// idioma de la interfaz y vive solo en messages/zh.json (namespace XiaomoPhrase).
import contract from '../../../design/xiaomo/experience/xiaomo-behaviors.json' with { type: 'json' };
import type { XiaomoAnimation, XiaomoExpression } from './Xiaomo.types';

export type ExperienceEventId = keyof typeof contract.events;
export type ExperienceBehavior = {
  role: 'student' | 'teacher' | 'both';
  expression: XiaomoExpression;
  animation: XiaomoAnimation;
  size: number;
  frequency: 'once_account' | 'once_session' | 'once_practice' | 'once_card' | 'once_achievement' | 'state';
  cooldownMs: number;
  allowHeavy: boolean;
  messageKey: string;
  optional: boolean;
  fallbackAnimation: XiaomoAnimation;
  placement: string;
  motionMaxMs: number;
};

export const EXPERIENCE_RULES = contract.rules;
export const EXPERIENCE_EVENTS = contract.events as unknown as Record<ExperienceEventId, ExperienceBehavior>;
export const EXPERIENCE_EVENT_IDS = Object.keys(contract.events) as ExperienceEventId[];

/** Las cuatro autovaloraciones del MVP (1–4 en la práctica) y su evento. No son acierto/error. */
export const RATING_EVENTS = {
  1: 'practice.rating.unknown',
  2: 'practice.rating.hard',
  3: 'practice.rating.good',
  4: 'practice.rating.easy',
} as const satisfies Record<number, ExperienceEventId>;
/** Eventos que afirman acierto o error: solo para ejercicios con solución objetiva. */
export const OBJECTIVE_ONLY: ExperienceEventId[] = ['practice.correct', 'practice.incorrect'];
export const ratingEvent = (rating: 1 | 2 | 3 | 4): ExperienceEventId => RATING_EVENTS[rating];

/** Contextos donde Xiaomo se oculta del todo (reglas disableIn…). */
export type BlockedContext = 'none' | 'presentation' | 'audio' | 'strokes';

export interface ExperienceContext {
  role: 'student' | 'teacher';
  /** Preferencia efectiva de movimiento reducido. */
  reducedMotion?: boolean;
  /** Ahorro de datos del navegador. */
  saveData?: boolean;
  blocked?: BlockedContext;
  /** La respuesta se evaluó de forma objetiva (ejercicio con solución). Sin esto, «correcto/incorrecto» no se muestra. */
  objectiveResult?: boolean;
  /** Identificadores estables de lo que se está haciendo: acotan la frecuencia. */
  cardId?: string;
  practiceId?: string;
  achievementId?: string;
  /** El logro está confirmado y visible (condición para una animación pesada). */
  achievementConfirmed?: boolean;
}

export type HideReason = 'blocked-context' | 'role' | 'frequency' | 'lower-priority' | 'missing-scope' | 'not-objective';
export type MotionNote = 'reduced-motion' | 'cooldown' | 'heavy-not-allowed' | 'repeat' | 'save-data';

export type Decision =
  | { show: false; event: ExperienceEventId; reason: HideReason; detail?: string }
  | {
      show: true;
      event: ExperienceEventId;
      expression: XiaomoExpression;
      animation: XiaomoAnimation;
      size: number;
      allowHeavy: boolean;
      messageKey: string;
      motionMaxMs: number;
      /** Evento al que reemplaza (una sola mascota visible). */
      replaces?: ExperienceEventId;
      /** Por qué se quitó el movimiento, si se quitó. */
      notes: MotionNote[];
      /** frequency: «once_account» se degradó a la sesión porque no hay persistencia. */
      degraded?: boolean;
      /** Es la misma instancia ya visible: no se reproduce de nuevo. */
      repeat?: boolean;
    };

export interface ExperienceOptions {
  now: () => number;
  /** Persistencia de «una vez por cuenta». Sin ella se degrada a «una vez por sesión». */
  persistence?: { has(key: string): boolean; add(key: string): void };
}

const WILDCARD = (pattern: string, id: string) => (pattern.endsWith('.*') ? id.startsWith(pattern.slice(0, -1)) : pattern === id);
/** 0 = máxima prioridad. */
export const priorityOf = (id: ExperienceEventId) => EXPERIENCE_RULES.priority.findIndex((p) => WILDCARD(p, id));

/** Estado de una carga: nada antes de 800 ms, animada hasta los 5 s, estática después. */
export function loadingPhase(elapsedMs: number): 'hidden' | 'animated' | 'static' {
  if (elapsedMs < EXPERIENCE_RULES.loadingDelayMs) return 'hidden';
  return elapsedMs < EXPERIENCE_RULES.loadingDelayMs + EXPERIENCE_RULES.loadingMotionMaxMs ? 'animated' : 'static';
}

export class XiaomoExperience {
  private session = new Set<string>();
  private lastMotionAt = -Infinity;
  private activeEvent: ExperienceEventId | null = null;
  private activeKey: string | null = null;

  private opts: ExperienceOptions;
  constructor(opts: ExperienceOptions) {
    this.opts = opts;
  }

  get active() {
    return this.activeEvent;
  }

  /** Alcance de la frecuencia: a qué identificador se ata «una vez». */
  private scopeKey(id: ExperienceEventId, ctx: ExperienceContext): string | null {
    switch (EXPERIENCE_EVENTS[id].frequency) {
      case 'once_card': return ctx.cardId ? `${id}@card:${ctx.cardId}` : null;
      case 'once_practice': return ctx.practiceId ? `${id}@practice:${ctx.practiceId}` : null;
      case 'once_achievement': return ctx.achievementId ? `${id}@achievement:${ctx.achievementId}` : null;
      default: return id;
    }
  }

  /** Una pantalla pide mostrar un evento. Devuelve qué hacer; no pinta nada. */
  request(id: ExperienceEventId, ctx: ExperienceContext): Decision {
    const b = EXPERIENCE_EVENTS[id];
    if (ctx.blocked && ctx.blocked !== 'none') return { show: false, event: id, reason: 'blocked-context', detail: ctx.blocked };
    if (b.role !== 'both' && b.role !== ctx.role) return { show: false, event: id, reason: 'role', detail: `${b.role} ≠ ${ctx.role}` };
    // Una autoevaluación (1–4) nunca es un acierto o un error: esos dos eventos exigen un resultado objetivo.
    if (OBJECTIVE_ONLY.includes(id) && ctx.objectiveResult !== true) return { show: false, event: id, reason: 'not-objective' };
    const key = this.scopeKey(id, ctx);
    if (key === null) return { show: false, event: id, reason: 'missing-scope', detail: b.frequency };

    // Misma instancia ya visible (rerender, cambio de tema o de idioma): no se repite.
    const repeatOfActive = this.activeKey === key && this.activeEvent === id;
    const stateful = b.frequency === 'state';
    let degraded = false;
    if (!repeatOfActive && !stateful) {
      const persistent = b.frequency === 'once_account' && !!this.opts.persistence;
      degraded = b.frequency === 'once_account' && !this.opts.persistence;
      const seen = persistent ? this.opts.persistence!.has(key) : this.session.has(key);
      if (seen) return { show: false, event: id, reason: 'frequency', detail: b.frequency };
    }

    // Una sola mascota visible: gana la de mayor prioridad; la otra no se encola.
    let replaces: ExperienceEventId | undefined;
    if (!repeatOfActive && this.activeEvent) {
      if (priorityOf(id) > priorityOf(this.activeEvent)) return { show: false, event: id, reason: 'lower-priority', detail: this.activeEvent };
      replaces = this.activeEvent;
    }

    // Movimiento: las excepciones convierten la pose en estática, sin quitar el texto.
    const notes: MotionNote[] = [];
    let animation = b.animation;
    let allowHeavy = false;
    const heavy = b.allowHeavy && animation !== 'none';
    if (repeatOfActive) { animation = 'none'; notes.push('repeat'); }
    else if (animation !== 'none') {
      if (ctx.reducedMotion) { animation = 'none'; notes.push('reduced-motion'); }
      else if (heavy && ctx.saveData) { animation = 'none'; notes.push('save-data'); }
      else if (heavy && !ctx.achievementConfirmed) { animation = 'none'; notes.push('heavy-not-allowed'); }
      else if (!stateful && this.opts.now() - this.lastMotionAt < Math.max(EXPERIENCE_RULES.globalMotionCooldownMs, b.cooldownMs)) {
        animation = 'none'; notes.push('cooldown');
      } else allowHeavy = heavy;
    }

    if (!repeatOfActive) {
      if (b.frequency === 'once_account' && this.opts.persistence) this.opts.persistence.add(key);
      else if (!stateful) this.session.add(key);
      if (animation !== 'none' && !stateful) this.lastMotionAt = this.opts.now();
    }
    this.activeEvent = id;
    this.activeKey = key;
    return {
      show: true, event: id, expression: b.expression, animation, size: b.size, allowHeavy,
      messageKey: b.messageKey, motionMaxMs: animation === 'none' ? 0 : b.motionMaxMs, replaces,
      notes, ...(degraded && { degraded }), ...(repeatOfActive && { repeat: true }),
    };
  }

  /** Cambia la persistencia de «una vez por cuenta» (p. ej. al disponer o no de ella). */
  setPersistence(persistence?: ExperienceOptions['persistence']) {
    this.opts = { ...this.opts, persistence };
  }

  /** La mascota visible se retira (cambio de pantalla, desmontaje o fin de la carga). */
  dismiss() {
    this.activeEvent = null;
    this.activeKey = null;
  }

  /** Sesión nueva: se olvida lo «una vez por sesión»; lo de cuenta, si hay persistencia, se conserva. */
  newSession() {
    this.session.clear();
    this.dismiss();
    this.lastMotionAt = -Infinity;
  }
}
