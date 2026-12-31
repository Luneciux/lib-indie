"use client";

import { useEffect, useRef, useState } from "react";
import { tick, type Clock } from "@/lib/focus-clock";

const readKept = (key: string): Clock | null => {
  try {
    const kept = JSON.parse(localStorage.getItem(key) ?? "null") as Clock | null;
    return kept?.id && kept.phase ? kept : null;
  } catch {
    return null;
  }
};
const keep = (key: string, clock: Clock | null) => {
  try {
    if (clock) localStorage.setItem(key, JSON.stringify(clock));
    else localStorage.removeItem(key);
  } catch {
    // Aba privada: o timer funciona, só não volta depois de fechar.
  }
};

/** Segura a tela acesa enquanto o tempo corre. Ela solta sozinha quando a aba some, então pede de novo na volta. */
export function useAwake(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let gone = false;
    const ask = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const got = await navigator.wakeLock.request("screen");
        if (gone) await got.release();
        else lock = got;
      } catch {
        // Bateria fraca ou sem permissão: a tela apaga, e a conta do tempo continua certa.
      }
    };
    void ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", ask);
      void lock?.release();
    };
  }, [on]);
}

export const forgetClock = (key: string) => keep(key, null);

/** O relógio aberto neste aparelho: continua depois de recarregar, avisa quando a fase muda e segura a tela acesa. */
export function useClock(key: string, awake = true) {
  const [clock, setClock] = useState<Clock | null>(null);
  const [now, setNow] = useState(0);
  const sound = useRef<AudioContext | null>(null);

  const change = (next: Clock | null) => {
    setNow(Date.now());
    setClock(next);
    keep(key, next);
  };

  // Leitura que ficou aberta neste aparelho continua de onde estava.
  useEffect(() => {
    const kept = readKept(key);
    if (!kept) return;
    const at = Date.now();
    setNow(at);
    setClock(tick(kept, at));
  }, [key]);

  useEffect(() => {
    const beat = () => setNow(Date.now());
    const timer = setInterval(beat, 500);
    document.addEventListener("visibilitychange", beat);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", beat);
    };
  }, []);

  // A fase muda quando o tempo dela acaba, com um toque para quem não está olhando.
  useEffect(() => {
    if (!clock) return;
    const next = tick(clock, now);
    if (next === clock) return;
    setClock(next);
    keep(key, next);
    navigator.vibrate?.([200, 100, 200]);
    const audio = sound.current;
    if (!audio) return;
    [0, 0.35].forEach((delay, i) => {
      const [tone, volume] = [audio.createOscillator(), audio.createGain()];
      const at = audio.currentTime + delay;
      tone.frequency.value = next.phase === "pausa" ? [660, 880][i]! : [880, 660][i]!;
      volume.gain.setValueAtTime(0.0001, at);
      volume.gain.exponentialRampToValueAtTime(0.25, at + 0.03);
      volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
      tone.connect(volume).connect(audio.destination);
      tone.start(at);
      tone.stop(at + 1);
    });
  }, [clock, now, key]);

  useAwake(awake && clock !== null && clock.since !== null);

  /** O navegador só libera som depois de um toque. */
  const allowSound = () => {
    try {
      sound.current ??= new AudioContext();
      void sound.current.resume();
    } catch {
      // Sem som, fica a vibração.
    }
  };

  return { clock, now, change, allowSound };
}
