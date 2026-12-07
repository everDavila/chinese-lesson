import type { xiaomoConfig } from './xiaomo.config';
export type XiaomoExpression = keyof typeof xiaomoConfig.assets;
export type XiaomoCssAnimation = keyof typeof xiaomoConfig.css;
export type XiaomoFrameAnimation = keyof typeof xiaomoConfig.frames;
export type XiaomoAnimation = 'none' | XiaomoCssAnimation | XiaomoFrameAnimation;
export type XiaomoReducedMotion = 'system' | 'reduce' | 'no-preference';
/** Qué está haciendo Xiaomo: distingue la pausa manual de la preferencia de movimiento reducido. */
export type XiaomoMotionState = 'static' | 'playing' | 'paused' | 'reduced';
export interface XiaomoProps {
  expression?: XiaomoExpression;
  animation?: XiaomoAnimation;
  size?: number;
  theme?: 'auto' | 'light' | 'dark';
  format?: 'auto' | 'icon' | 'illustration';
  alt?: string;
  className?: string;
  /** Pausa manual. CSS: congela el movimiento donde está y se reanuda. WebP animado: vuelve a la pose estática. */
  paused?: boolean;
  /**
   * Preferencia de movimiento reducido. 'system' (por defecto) sigue al sistema; 'reduce' y
   * 'no-preference' la fuerzan (útil para probar). Con movimiento reducido no hay animación.
   */
  reducedMotion?: XiaomoReducedMotion;
  /** Permite los WebP animados pesados (usage "specific" en el manifest). Sin esto se usa su cssFallback. */
  allowHeavy?: boolean;
  /**
   * Duración máxima del movimiento, en milisegundos. Al cumplirse, la mascota queda estática (pose fija, sin
   * animación) y no se mueve de nuevo hasta que cambie `animation` o `replayKey`. Solo detiene la animación:
   * no cancela nada de la pantalla. No corre con movimiento reducido ni en pausa.
   */
  maxDuration?: number;
  eager?: boolean;
  /** Change to replay a one-shot animation. */
  replayKey?: string | number;
  /** Optional Next.js basePath, e.g. /renshi. */
  basePath?: string;
}
