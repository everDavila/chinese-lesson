'use client';

import { useEffect, useState } from 'react';
import { xiaomoConfig as config } from './xiaomo.config';
import type { XiaomoProps, XiaomoCssAnimation, XiaomoFrameAnimation } from './Xiaomo.types';
import './Xiaomo.css';

function useReducedMotion() {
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

export function Xiaomo({ expression, animation = 'none', size = 96, theme = 'auto',
  format = 'auto', alt = '', className, paused = false, eager = false,
  replayKey = 0, basePath = '' }: XiaomoProps) {
  const reduced = useReducedMotion();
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
  const cssMotion = Object.prototype.hasOwnProperty.call(config.css, animation) ? config.css[animation as XiaomoCssAnimation] : undefined;
  const frame = Object.prototype.hasOwnProperty.call(config.frames, animation) ? config.frames[animation as XiaomoFrameAnimation] : undefined;
  const pose = expression ?? cssMotion?.expression ?? (animation === 'blink' ? 'neutral' : 'default');
  const staticAsset = config.assets[pose] ?? config.assets.default;
  const resolution = px <= 128 ? '256' : '512';
  const staticSrc = staticAsset.src[resolution];
  // Frame animations have baked-in poses, unlike CSS. An explicit different pose takes precedence.
  const framePose = animation === 'blink' ? 'neutral' : 'default';
  const canAnimateFrame = !!frame && (!expression || expression === framePose) && !icon && !reduced && !paused;
  const path = icon ? (px <= 16 ? (dark ? config.icon.faviconDark : config.icon.faviconLight) : (dark ? config.icon.dark : config.icon.light)) : canAnimateFrame && frame ? frame.src : staticSrc;
  const prefix = basePath.replace(/\/$/, '');
  const identity = `${path}:${replayKey}`;
  const [failed, setFailed] = useState<string | null>(null);
  const [fallbackFailed, setFallbackFailed] = useState<string | null>(null);
  const fallback = failed === identity;
  const src = prefix + (fallback ? (icon ? config.icon.faviconLight : staticSrc) : path);
  const motion = !icon && !reduced && !paused && cssMotion ? animation : undefined;
  if (fallbackFailed === identity) return <span className={className} style={{ display: 'inline-block', width: px, height: px }} role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={!alt || undefined} />;
  return (
    <span className={['xiaomo-root', className].filter(Boolean).join(' ')} style={{ width: px, height: px }} data-xiaomo-theme={dark ? 'dark' : 'light'}>
      {/* Native img preserves animated WebP and avoids runtime image transformations. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={`${identity}:${fallback}:${motion ?? ''}`} src={src} width={px} height={px} alt={alt}
        loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false}
        className={'xiaomo-image'} data-kind={icon ? 'icon' : 'illustration'} data-motion={motion}
        onError={() => fallback ? setFallbackFailed(identity) : setFailed(identity)} />
    </span>
  );
}
