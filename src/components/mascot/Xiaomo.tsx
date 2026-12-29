'use client';

import { useEffect, useState } from 'react';
import { xiaomoConfig as config } from './xiaomo.config';
import type { XiaomoProps, XiaomoCssAnimation, XiaomoFrameAnimation, XiaomoAnimation, XiaomoMotionState } from './Xiaomo.types';
import './Xiaomo.css';

function useSystemReducedMotion() {
  // Static first, including SSR, to avoid starting motion before preference is known.
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return reduced;
}

// Los WebP animados llevan una pose fija: blink usa neutral, el resto default.
const framePose = (animation: string) => (animation === 'blink' ? 'neutral' : 'default');

export function Xiaomo({ expression, animation = 'none', size = 96, theme = 'auto',
  format = 'auto', alt = '', className, paused = false, reducedMotion = 'system', allowHeavy = false,
  maxDuration, eager = false, replayKey = 0, basePath = '' }: XiaomoProps) {
  const systemReduced = useSystemReducedMotion();
  const reduced = reducedMotion === 'reduce' ? true : reducedMotion === 'no-preference' ? false : systemReduced;
  const [systemDark, setSystemDark] = useState(false);
  const [themeDark, setThemeDark] = useState<boolean | null>(null);
  useEffect(() => {
    if (theme !== 'auto') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => {
      setSystemDark(media.matches);
      const nodes = [document.documentElement, document.body];
      const explicit = nodes.map(n => n.getAttribute('data-theme')).find(v => v === 'dark' || v === 'light');
      setThemeDark(explicit ? explicit === 'dark' : nodes.some(n => n.classList.contains('dark')) ? true : nodes.some(n => n.classList.contains('light')) ? false : null);
    };
    update();
    const observer = new MutationObserver(update);
    [document.documentElement, document.body].forEach(n => observer.observe(n, { attributes: true, attributeFilter: ['class', 'data-theme'] }));
    media.addEventListener('change', update);
    return () => { observer.disconnect(); media.removeEventListener('change', update); };
  }, [theme]);
  const dark = theme === 'dark' || (theme === 'auto' && (themeDark ?? systemDark));
  const px = Number.isFinite(size) ? Math.max(16, Math.min(512, Math.round(size))) : 96;
  const icon = format === 'icon' || (format === 'auto' && px < 48);

  // Política de peso (manifest): un WebP "specific" pesa más de 600 KB y no se carga
  // sin allowHeavy; en su lugar va su cssFallback (o la pose estática si es null).
  const requestedFrame = Object.prototype.hasOwnProperty.call(config.frames, animation) ? config.frames[animation as XiaomoFrameAnimation] : undefined;
  const heavyBlocked = !!requestedFrame && requestedFrame.usage === 'specific' && !allowHeavy;
  const effective: XiaomoAnimation = heavyBlocked ? ((('cssFallback' in requestedFrame ? requestedFrame.cssFallback : null) ?? 'none') as XiaomoAnimation) : animation;
  const cssMotion = Object.prototype.hasOwnProperty.call(config.css, effective) ? config.css[effective as XiaomoCssAnimation] : undefined;
  const frame = heavyBlocked ? undefined : requestedFrame;

  const pose = expression ?? (heavyBlocked ? framePose(animation) : cssMotion?.expression ?? framePose(effective));
  const staticAsset = config.assets[pose as keyof typeof config.assets] ?? config.assets.default;
  const resolution = px <= 128 ? '256' : '512';
  const staticSrc = staticAsset.src[resolution];
  // Frame animations have baked-in poses, unlike CSS. An explicit different pose takes precedence.
  const frameFits = !!frame && (!expression || expression === framePose(effective));
  // maxDuration: al cumplirse el tiempo la mascota queda estática. Solo corta la animación (no toca nada de
  // quien la usa, p. ej. una carga en curso). El tiempo corre únicamente mientras se está moviendo: con
  // movimiento reducido o en pausa no hay temporizador. La clave no depende de la ruta del archivo, que sí
  // cambia al detenerse; si no, detenerla la reiniciaría.
  const runKey = `${effective}:${replayKey}:${requestedFrame ? 'frame' : 'css'}`;
  const [stoppedKey, setStoppedKey] = useState<string | null>(null);
  const moving = !icon && !reduced && !paused && (!!cssMotion || frameFits);
  useEffect(() => {
    if (!maxDuration || maxDuration <= 0 || !moving) return;
    const timer = setTimeout(() => setStoppedKey(runKey), maxDuration);
    return () => clearTimeout(timer);
  }, [maxDuration, moving, runKey]);
  const stopped = stoppedKey === runKey;
  const canAnimateFrame = frameFits && !icon && !reduced && !paused && !stopped;
  const path = icon ? (px <= 16 ? (dark ? config.icon.faviconDark : config.icon.faviconLight) : (dark ? config.icon.dark : config.icon.light)) : canAnimateFrame && frame ? frame.src : staticSrc;
  const prefix = basePath.replace(/\/$/, '');
  const identity = `${path}:${replayKey}`;
  const [failed, setFailed] = useState<string | null>(null);
  const [fallbackFailed, setFallbackFailed] = useState<string | null>(null);
  const fallback = failed === identity;
  const src = prefix + (fallback ? (icon ? config.icon.faviconLight : staticSrc) : path);

  // CSS: con movimiento reducido no hay animación; en pausa manual se conserva y se congela donde está.
  const motion = !icon && !reduced && !stopped && cssMotion ? (effective as XiaomoCssAnimation) : undefined;
  const wantsMotion = !icon && effective !== 'none' && (!!cssMotion || frameFits);
  const state: XiaomoMotionState = !wantsMotion || stopped ? 'static' : reduced ? 'reduced' : paused ? 'paused' : 'playing';

  if (fallbackFailed === identity) return <span className={className} style={{ display: 'inline-block', width: px, height: px }} role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={!alt || undefined} />;
  return (
    <span className={['xiaomo-root', className].filter(Boolean).join(' ')} style={{ width: px, height: px }} data-xiaomo-theme={dark ? 'dark' : 'light'} data-xiaomo-state={state}>
      {/* Native img preserves animated WebP and avoids runtime image transformations. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={`${identity}:${fallback}:${motion ?? ''}`} src={src} width={px} height={px} alt={alt}
        loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false}
        className="xiaomo-image" data-kind={icon ? 'icon' : 'illustration'} data-motion={motion}
        data-paused={motion && paused ? 'true' : undefined}
        onError={() => fallback ? setFallbackFailed(identity) : setFailed(identity)} />
    </span>
  );
}
