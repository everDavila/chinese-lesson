import { hashTexto } from "@/lib/audio-hash";

// Audio: voz neuronal pregenerada y, si falta, la síntesis del navegador (gratis;
// su calidad depende de las voces chinas instaladas en el sistema).
// Velocidad elegida por el alumno en sus ajustes (student-store, clave
// «renshi:alumno:preferencias», campo audioRate). Se lee aquí para que valga en
// todos los botones de audio sin pasar la preferencia por cada componente.
const RATES = [0.6, 0.8, 1];
function savedRate(): number {
  try {
    const raw = localStorage.getItem("renshi:alumno:preferencias");
    const rate = raw ? (JSON.parse(raw) as { audioRate?: unknown }).audioRate : undefined;
    if (typeof rate === "number" && RATES.includes(rate)) return rate;
  } catch {}
  return 0.8;
}

// Orden de reproducción: audio pregenerado con voz neuronal (Azure, ver
// ARQUITECTURA §3.4 y scripts/generar-audios-azure.mjs) → voz del navegador.
// Lo que aún no tiene audio suena como antes, así que se puede avanzar de a poco.
// La voz es una constante; cuando exista la segunda, será una preferencia del
// alumno junto a audioRate (los audios ya se guardan por voz).
export const VOZ_AUDIO = "zh-CN-XiaoxiaoNeural";
// Versión lenta de la misma voz, generada por Azure al 80 % (generar-audios-azure.mjs --lento). A 0.8 y 0.6
// suena esa, a 1 y 0.75 de velocidad: estirar el mp3 normal hasta 0.8 deja la voz arrastrada y algo metálica.
const VOZ_LENTA = `${VOZ_AUDIO}-lento`;
const RITMO_LENTO = 0.8;
// v3: el catálogo guarda también qué textos tienen versión lenta (v2 solo la normal).
const CLAVE_CACHE = "renshi:audios-voz:v3";
const CACHE_MS = 6 * 60 * 60 * 1000;
const REINTENTO_MS = 5 * 60 * 1000;
// Un catálogo recordado más de esto puede ir atrasado: ante un texto que no figura, se prueba el mp3 y se recarga.
const CACHE_DUDOSO_MS = 5 * 60 * 1000;

// Qué textos tienen audio: se baja una vez (unos 3 000 hashes de 16 caracteres)
// y se recuerda 6 h. Hasta que llega, todo suena con la voz del navegador.
let conAudio: Set<string> | null = null;
let conLento: Set<string> = new Set();
let cargando = false;
let ultimoFallo = 0;
// Cuándo se guardó el catálogo que se está usando, si salió del almacenamiento local (null: recién bajado de la red).
let desdeCache: number | null = null;

// Avisa a quien dependa de «¿puede sonar chino aquí?» cuando termina de bajar el catálogo.
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((cb) => cb());

function cargarAudios(forzar = false) {
  if ((conAudio && !forzar) || cargando || typeof window === "undefined") return;
  if (Date.now() - ultimoFallo < REINTENTO_MS) return;
  try {
    const raw = localStorage.getItem(CLAVE_CACHE);
    const c = raw ? (JSON.parse(raw) as { t?: number; voz?: string; h?: unknown; l?: unknown }) : null;
    if (!forzar && c && c.voz === VOZ_AUDIO && Array.isArray(c.h) && Date.now() - (c.t ?? 0) < CACHE_MS) {
      conAudio = new Set(c.h as string[]);
      conLento = new Set(Array.isArray(c.l) ? (c.l as string[]) : []);
      desdeCache = c.t ?? 0;
      setTimeout(avisar, 0);
      return;
    }
  } catch {}
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key) return;
  cargando = true;
  (async () => {
    const bajar = async (voz: string) => {
      const hashes: string[] = [];
      for (let desde = 0; ; desde += 1000) {
        const r = await fetch(`${base}/rest/v1/audios_voz?select=texto_hash&voz=eq.${voz}&order=texto_hash`, {
          headers: { apikey: key, Range: `${desde}-${desde + 999}`, "Range-Unit": "items" },
        });
        if (!r.ok) throw new Error(String(r.status));
        const filas = (await r.json()) as { texto_hash: string }[];
        hashes.push(...filas.map((f) => f.texto_hash));
        if (filas.length < 1000) return hashes;
      }
    };
    try {
      // La lenta es un extra: si falla, todo suena con la normal.
      const [hashes, lentos] = await Promise.all([bajar(VOZ_AUDIO), bajar(VOZ_LENTA).catch(() => [] as string[])]);
      conAudio = new Set(hashes);
      conLento = new Set(lentos);
      desdeCache = null;
      avisar();
      try { localStorage.setItem(CLAVE_CACHE, JSON.stringify({ t: Date.now(), voz: VOZ_AUDIO, h: hashes, l: lentos })); } catch {}
    } catch {
      ultimoFallo = Date.now();
    } finally {
      cargando = false;
    }
  })();
}

// Se baja al cargar la página, para que el primer clic ya pueda usar los audios.
if (typeof window !== "undefined") setTimeout(cargarAudios, 0);

// Audio mp3 en curso. `onEnd` se guarda para llamarlo una sola vez si otra
// locución lo corta (igual que hacía la voz del navegador al cancelarse).
let enCurso: { audio: HTMLAudioElement; onEnd?: () => void } | null = null;

function cortarMp3() {
  const e = enCurso;
  if (!e) return;
  enCurso = null;
  e.audio.pause();
  e.onEnd?.();
}

/** Corta lo que esté sonando (audio pregenerado o voz del navegador). */
export function stopChinese() {
  if (typeof window === "undefined") return;
  cortarMp3();
  window.speechSynthesis?.cancel();
}

function hablarConNavegador(text: string, rate: number, onEnd?: () => void) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "zh-CN";
  utterance.rate = rate;
  if (onEnd) {
    utterance.onend = onEnd;
    utterance.onerror = onEnd;
  }
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang.startsWith("zh"));
  if (voice) utterance.voice = voice;
  window.speechSynthesis.speak(utterance);
}

// `onEnd` se llama al terminar o si el audio falla o lo corta otra locución (el llamador decide si le sirve).
// `spoken`: lo que dice la voz del navegador si no hay mp3, cuando `text` es solo la clave del audio (el simulacro
// marca las voces con «女：» y «男：», que no deben leerse en voz alta).
export function speakChinese(text: string, rate = savedRate(), onEnd?: () => void, spoken = text) {
  if (typeof window === "undefined") return;
  cargarAudios();
  cortarMp3();
  const hash = conAudio ? hashTexto(text) : "";
  // Un texto ausente de un catálogo viejo puede tener audio desde hace poco (p. ej. los de la radio): se
  // intenta el mp3 igual (si falla, suena la voz del navegador) y se recarga el catálogo para la próxima.
  const catalogoViejo = !!conAudio && desdeCache !== null && Date.now() - desdeCache > CACHE_DUDOSO_MS;
  if (catalogoViejo && !conAudio?.has(hash)) cargarAudios(true);
  if (conAudio?.has(hash) || (catalogoViejo && hash)) {
    window.speechSynthesis?.cancel();
    // La velocidad del alumno se aplica al reproducir. Por debajo de 1, si hay versión lenta, se parte de ella
    // (generada al 80 %) y apenas se toca: 0.8 suena tal cual y 0.6 al 75 %.
    const lento = rate < 1 && conLento.has(hash);
    const audio = new Audio(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/audio/azure/${lento ? VOZ_LENTA : VOZ_AUDIO}/${hash}.mp3`);
    audio.playbackRate = lento ? rate / RITMO_LENTO : rate;
    const e = { audio, onEnd };
    enCurso = e;
    const alFallar = () => {
      if (enCurso !== e) return; // ya lo cortó otra locución: no hay nada que rescatar
      enCurso = null;
      hablarConNavegador(spoken, rate, onEnd);
    };
    audio.onended = () => {
      if (enCurso !== e) return;
      enCurso = null;
      onEnd?.();
    };
    audio.onerror = alFallar;
    audio.play().catch(alFallar);
    return;
  }
  hablarConNavegador(spoken, rate, onEnd);
}

/**
 * Llama a `cb` cuando ya se sabe qué textos tienen audio pregenerado, o pasado `maxWaitMs`. Para lo que
 * suena solo al entrar: en la primera visita la lista aún está bajando y saldría la voz del navegador.
 * Devuelve cómo cancelarlo.
 */
export function whenAudioReady(cb: () => void, maxWaitMs = 2500): () => void {
  cargarAudios();
  if (conAudio) {
    cb();
    return () => {};
  }
  const cancel = () => {
    clearTimeout(timer);
    oyentes.delete(done);
  };
  const done = () => {
    cancel();
    cb();
  };
  const timer = setTimeout(done, maxWaitMs);
  oyentes.add(done);
  return cancel;
}

// ¿Hay voz china en este dispositivo? Las voces cargan tarde (evento
// «voiceschanged»), así que va como store para useSyncExternalStore. Sin voz, un
// juego que esconde el carácter para que decida el oído no se puede jugar.
// También cuenta el audio pregenerado: un celular sin voz china sí puede oír los mp3 de Azure.
export const chineseVoiceStore = {
  subscribe(cb: () => void) {
    if (typeof window === "undefined") return () => {};
    oyentes.add(cb);
    cargarAudios();
    const sintesis = "speechSynthesis" in window ? window.speechSynthesis : null;
    sintesis?.addEventListener("voiceschanged", cb);
    return () => {
      oyentes.delete(cb);
      sintesis?.removeEventListener("voiceschanged", cb);
    };
  },
  snapshot(): boolean {
    if (typeof window === "undefined") return false;
    if (conAudio && conAudio.size > 0) return true;
    if (!("speechSynthesis" in window)) return false;
    return window.speechSynthesis.getVoices().some((v) => v.lang.toLowerCase().startsWith("zh"));
  },
  serverSnapshot: () => false,
};
