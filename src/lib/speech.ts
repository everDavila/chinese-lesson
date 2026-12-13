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
// v2: invalida los catálogos guardados antes de que la radio tuviera sus audios (v1 los ocultaba hasta 6 h).
const CLAVE_CACHE = "renshi:audios-voz:v2";
const CACHE_MS = 6 * 60 * 60 * 1000;
const REINTENTO_MS = 5 * 60 * 1000;
// Un catálogo recordado más de esto puede ir atrasado: ante un texto que no figura, se prueba el mp3 y se recarga.
const CACHE_DUDOSO_MS = 5 * 60 * 1000;

// Qué textos tienen audio: se baja una vez (unos 3 000 hashes de 16 caracteres)
// y se recuerda 6 h. Hasta que llega, todo suena con la voz del navegador.
let conAudio: Set<string> | null = null;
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
    const c = raw ? (JSON.parse(raw) as { t?: number; voz?: string; h?: unknown }) : null;
    if (!forzar && c && c.voz === VOZ_AUDIO && Array.isArray(c.h) && Date.now() - (c.t ?? 0) < CACHE_MS) {
      conAudio = new Set(c.h as string[]);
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
    try {
      const hashes: string[] = [];
      for (let desde = 0; ; desde += 1000) {
        const r = await fetch(`${base}/rest/v1/audios_voz?select=texto_hash&voz=eq.${VOZ_AUDIO}&order=texto_hash`, {
          headers: { apikey: key, Range: `${desde}-${desde + 999}`, "Range-Unit": "items" },
        });
        if (!r.ok) throw new Error(String(r.status));
        const filas = (await r.json()) as { texto_hash: string }[];
        hashes.push(...filas.map((f) => f.texto_hash));
        if (filas.length < 1000) break;
      }
      conAudio = new Set(hashes);
      desdeCache = null;
      avisar();
      try { localStorage.setItem(CLAVE_CACHE, JSON.stringify({ t: Date.now(), voz: VOZ_AUDIO, h: hashes })); } catch {}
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
export function speakChinese(text: string, rate = savedRate(), onEnd?: () => void) {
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
    // La velocidad del alumno se aplica al reproducir (el audio se generó a ritmo normal).
    const audio = new Audio(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/audio/azure/${VOZ_AUDIO}/${hash}.mp3`);
    audio.playbackRate = rate;
    const e = { audio, onEnd };
    enCurso = e;
    const alFallar = () => {
      if (enCurso !== e) return; // ya lo cortó otra locución: no hay nada que rescatar
      enCurso = null;
      hablarConNavegador(text, rate, onEnd);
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
  hablarConNavegador(text, rate, onEnd);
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
