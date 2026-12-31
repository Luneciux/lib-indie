"use client";

import { useEffect, useRef, useState } from "react";
import { audioExt, audioProblem, audioType } from "@/lib/audio";

const FORMATS = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

type Options = { /** Segundos de gravação. */ limit: number; /** Bytes. */ maxSize: number; onAudio?: () => void; onError: (text: string) => void };

/** Grava pelo microfone ou recebe um arquivo do aparelho. */
export function useAudioInput({ limit, maxSize, onAudio, onError }: Options) {
  const [audio, setAudio] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [recorder, setRecorder] = useState<MediaRecorder | null>(null);

  useEffect(() => () => URL.revokeObjectURL(preview), [preview]);

  // O cronômetro para a gravação no limite, e sair da tela desliga o microfone.
  useEffect(() => {
    if (!recorder) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => {
      clearInterval(timer);
      if (recorder.state !== "inactive") recorder.stop();
      recorder.stream.getTracks().forEach((t) => t.stop());
    };
  }, [recorder]);
  useEffect(() => {
    if (recorder && seconds >= limit) recorder.stop();
  }, [recorder, seconds, limit]);

  const take = (file: File) => {
    const problem = audioProblem(file, maxSize);
    if (problem) return onError(problem);
    onError("");
    setAudio(file);
    setPreview(URL.createObjectURL(file));
    onAudio?.();
  };

  const record = async () => {
    onError("");
    if (!navigator.mediaDevices || typeof MediaRecorder === "undefined")
      return onError("Este navegador não grava áudio. Mande um arquivo ou escreva o que achou.");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return onError("O microfone está bloqueado. Libere nas permissões do site, mande um arquivo ou escreva.");
    }
    const mimeType = FORMATS.find((f) => MediaRecorder.isTypeSupported(f));
    const created = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32_000 });
    const parts: Blob[] = [];
    created.ondataavailable = (e) => parts.push(e.data);
    created.onstop = () => {
      const file = new File(parts, "opiniao", { type: created.mimeType || mimeType || "audio/webm" });
      setRecorder(null);
      if (!file.size) return onError("A gravação saiu vazia. Tente de novo.");
      take(file);
    };
    setSeconds(0);
    created.start();
    setRecorder(created);
  };

  const clear = () => {
    setAudio(null);
    setPreview("");
  };

  return { audio, preview, seconds, limit, recording: recorder !== null, record, stop: () => recorder?.stop(), take, clear };
}

type Input = ReturnType<typeof useAudioInput>;

/** O botão de gravar e o de mandar um arquivo. again: já existe um áudio, e este entra no lugar. */
export function AudioButtons({ input, again, disabled }: { input: Input; again: boolean; disabled?: boolean }) {
  const picker = useRef<HTMLInputElement>(null);
  if (input.recording)
    return (
      <button type="button" className="mic on" onClick={input.stop}>
        <i aria-hidden />
        Parar, {clock(input.seconds)} de {clock(input.limit)}
      </button>
    );
  return (
    <>
      <button type="button" className="mic" onClick={input.record} disabled={disabled}>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3M6 11.5a6 6 0 0 0 12 0M12 17.5V21" />
        </svg>
        {again ? "Gravar de novo" : "Gravar um áudio"}
      </button>
      <button type="button" className="link" onClick={() => picker.current?.click()} disabled={disabled}>
        Mandar um áudio que já gravei
      </button>
      <input
        ref={picker}
        type="file"
        accept="audio/*,.opus,.ogg,.m4a,.mp3,.wav"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) input.take(file);
        }}
      />
      {input.preview && <audio src={input.preview} controls />}
    </>
  );
}

/** Leva a gravação a uma IA de fora: pela janela de compartilhar do celular, ou baixando o arquivo. */
export function TakeAudio({ input }: { input: Input }) {
  if (!input.preview || !input.audio) return null;
  const name = `opiniao.${audioExt(input.audio)}`;
  const file = new File([input.audio], name, { type: audioType(input.audio) ?? input.audio.type });
  return (
    <>
      {navigator.canShare?.({ files: [file] }) && (
        // Fechar a janela sem escolher um app não é erro.
        <button type="button" className="button quiet" onClick={() => void navigator.share({ files: [file] }).catch(() => {})}>
          Mandar o áudio para o app da IA
        </button>
      )}
      <a className="link" href={input.preview} download={name}>
        Baixar o áudio
      </a>
    </>
  );
}
