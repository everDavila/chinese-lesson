import type { xiaomoConfig } from './xiaomo.config';
export type XiaomoExpression = keyof typeof xiaomoConfig.assets;
export type XiaomoCssAnimation = keyof typeof xiaomoConfig.css;
export type XiaomoFrameAnimation = keyof typeof xiaomoConfig.frames;
export type XiaomoAnimation = 'none' | XiaomoCssAnimation | XiaomoFrameAnimation;
export interface XiaomoProps {
  expression?: XiaomoExpression;
  animation?: XiaomoAnimation;
  size?: number;
  theme?: 'auto' | 'light' | 'dark';
  format?: 'auto' | 'icon' | 'illustration';
  alt?: string;
  className?: string;
  paused?: boolean;
  eager?: boolean;
  /** Change to replay a one-shot animation. */
  replayKey?: string | number;
  /** Optional Next.js basePath, e.g. /renshi. */
  basePath?: string;
}
