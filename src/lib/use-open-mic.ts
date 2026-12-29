"use client";

import { useEffect, useRef } from "react";
import { audioContext } from "./last-door-sound";
import { downsample } from "./speaking-check";

// Micrófono abierto toda la partida (brief de «La última puerta», arquitectura punto 1): un solo
// permiso, aviso en vivo de «empezó la voz» para congelar el reloj, y escucha en pausa mientras
// suena algo del propio juego (si no, se oye a sí mismo). Solo capta cuando está «armado»: cada
// tablilla arma, el juego desarma al sonar audio o al resolverse. Al salir de la pestaña se suelta
// el micrófono (lo decide quien lo usa con `close`).
//
// ScriptProcessor está obsoleto, pero funciona en todos los navegadores sin cargar un módulo
// aparte; cambiarlo por AudioWorklet queda para cuando salga del laboratorio.

const BUFFER = 2048; // ~43 ms a 48 kHz: el aviso de voz llega rápido
/** Umbral mínimo de voz; con ruido de fondo sube a NOISE_FACTOR veces el piso medido. */
const VOICE_RMS = 0.02;
const NOISE_FACTOR = 3;
/** Ventanas seguidas sobre el umbral para dar por empezada la voz (~130 ms: filtra golpes, clics y ruidos cortos). */
const VOICE_RUN = 3;
/** Corta zumbidos y golpes graves (ventilador, mesa) antes de medir y de grabar; la voz queda intacta. */
const HIGHPASS_HZ = 100;
const PREROLL_MS = 350;
const SILENCE_STOP_MS = 1000;
const MAX_UTTERANCE_MS = 4500;
// Frases (avanzado): una pausa a mitad de frase no debe mandarla incompleta. Por calibrar con voz real;
// el tope queda bajo los 6 s que acepta el servidor.
const PHRASE_SILENCE_STOP_MS = 1600;
const PHRASE_MAX_UTTERANCE_MS = 5500;

export type OpenMic = {
  open: () => Promise<string | null>;
  close: () => void;
  /** keepPreroll=false descarta lo oído antes (p. ej. la cola de un audio del propio juego). phrase: más margen de silencio. */
  arm: (keepPreroll?: boolean, phrase?: boolean) => void;
  disarm: () => void;
  isOpen: () => boolean;
};

export function useOpenMic(handlers: { onVoiceStart: () => void; onUtterance: (pcm16k: Float32Array) => void }): OpenMic {
  const h = useRef(handlers);
  useEffect(() => {
    h.current = handlers;
  });
  const st = useRef<{
    stream: MediaStream | null;
    source: MediaStreamAudioSourceNode | null;
    proc: ScriptProcessorNode | null;
    mute: GainNode | null;
    filter: BiquadFilterNode | null;
    armed: boolean;
    /** Lo armado es una frase: más margen de silencio y de duración. */
    phrase: boolean;
    /** Piso de ruido (RMS) medido en las ventanas sin voz. */
    floor: number;
    capturing: boolean;
    run: number;
    preroll: Float32Array[];
    chunks: Float32Array[];
    voiceAt: number;
    startedAt: number;
  }>({ stream: null, source: null, proc: null, mute: null, filter: null, armed: false, phrase: false, floor: 0, capturing: false, run: 0, preroll: [], chunks: [], voiceAt: 0, startedAt: 0 });

  const reset = (keepPreroll = false) => {
    const s = st.current;
    s.capturing = false;
    s.run = 0;
    if (!keepPreroll) s.preroll = [];
    s.chunks = [];
  };

  const close = () => {
    const s = st.current;
    s.armed = false;
    reset();
    s.proc?.disconnect();
    s.source?.disconnect();
    s.mute?.disconnect();
    s.filter?.disconnect();
    s.stream?.getTracks().forEach((t) => t.stop());
    Object.assign(s, { stream: null, source: null, proc: null, mute: null, filter: null, floor: 0 });
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => close, []);

  async function open(): Promise<string | null> {
    if (st.current.stream) return null;
    const ctx = audioContext();
    if (!ctx || !navigator.mediaDevices?.getUserMedia) return "Este navegador no deja usar el micrófono.";
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      return e instanceof DOMException && e.name === "NotAllowedError" ? "El navegador no dio permiso para el micrófono." : "No se pudo abrir el micrófono.";
    }
    const source = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(BUFFER, 1, 1);
    const mute = ctx.createGain();
    mute.gain.value = 0;
    const rate = ctx.sampleRate;
    const prerollMax = Math.ceil((PREROLL_MS / 1000) * rate / BUFFER);
    proc.onaudioprocess = (ev) => {
      const s = st.current;
      const data = new Float32Array(ev.inputBuffer.getChannelData(0));
      let sum = 0;
      for (const x of data) sum += x * x;
      const rms = Math.sqrt(sum / data.length);
      const loud = rms >= Math.max(VOICE_RMS, s.floor * NOISE_FACTOR);
      const now = performance.now();
      if (!s.capturing) {
        // El colchón y el piso de ruido se llenan siempre, también desarmado: si el alumno habla
        // justo cuando aparece la tablilla, el comienzo de la palabra (la «ch», la «m») no se pierde.
        // Piso: aprende rápido el silencio y sube muy despacio con ruido constante (un ventilador
        // que arranca); una voz corta casi no lo mueve.
        s.floor = !s.floor ? rms : loud ? s.floor * 0.995 + rms * 0.005 : s.floor * 0.95 + rms * 0.05;
        s.preroll.push(data);
        if (s.preroll.length > prerollMax) s.preroll.shift();
        if (!s.armed) return;
        s.run = loud ? s.run + 1 : 0;
        if (s.run >= VOICE_RUN) {
          s.capturing = true;
          s.chunks = [...s.preroll];
          s.voiceAt = now;
          s.startedAt = now;
          h.current.onVoiceStart();
        }
        return;
      }
      s.chunks.push(data);
      if (loud) s.voiceAt = now;
      const [silenceMs, maxMs] = s.phrase ? [PHRASE_SILENCE_STOP_MS, PHRASE_MAX_UTTERANCE_MS] : [SILENCE_STOP_MS, MAX_UTTERANCE_MS];
      if (now - s.voiceAt >= silenceMs || now - s.startedAt >= maxMs) {
        const total = s.chunks.reduce((n, c) => n + c.length, 0);
        const all = new Float32Array(total);
        let o = 0;
        for (const c of s.chunks) {
          all.set(c, o);
          o += c.length;
        }
        s.armed = false;
        reset();
        h.current.onUtterance(downsample(all, rate));
      }
    };
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = HIGHPASS_HZ;
    source.connect(filter).connect(proc);
    proc.connect(mute);
    mute.connect(ctx.destination);
    Object.assign(st.current, { stream, source, proc, mute, filter });
    return null;
  }

  return {
    open,
    close,
    arm: (keepPreroll = true, phrase = false) => {
      reset(keepPreroll);
      st.current.phrase = phrase;
      st.current.armed = !!st.current.stream;
    },
    disarm: () => {
      st.current.armed = false;
      reset();
    },
    isOpen: () => !!st.current.stream,
  };
}
