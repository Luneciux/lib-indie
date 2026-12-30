"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ACCOUNT_PHOTO, CHARACTER_GROUPS, characterUrl, isCharacter, isPlain, PLAIN } from "@/lib/characters";
import { openPhoto } from "@/lib/photo";
import { Avatar } from "./avatar";

const SIDE = 480;
type Place = { x: number; y: number; zoom: number };
/** A foto sempre cobre o círculo. x e y vão de 0 a 1: que parte da sobra fica para fora à esquerda e em cima. */
const inside = (n: number) => Math.min(1, Math.max(0, n));

/** Arraste e aproxime até o rosto ficar no círculo. */
function Crop({ photo, place, onPlace }: { photo: { canvas: HTMLCanvasElement; url: string }; place: Place; onPlace: (p: Place) => void }) {
  const stage = useRef<HTMLDivElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const { width, height } = photo.canvas;
  const small = Math.min(width, height);
  const [w, h] = [(width / small) * place.zoom, (height / small) * place.zoom];
  const shift = (dx: number, dy: number) =>
    onPlace({ ...place, x: w > 1 ? inside(place.x - dx / (w - 1)) : place.x, y: h > 1 ? inside(place.y - dy / (h - 1)) : place.y });
  const move = (e: PointerEvent) => {
    if (!last.current) return;
    const side = stage.current!.clientWidth;
    const by = { x: (e.clientX - last.current.x) / side, y: (e.clientY - last.current.y) / side };
    last.current = { x: e.clientX, y: e.clientY };
    shift(by.x, by.y);
  };
  const nudge = (e: KeyboardEvent) => {
    const by = { ArrowLeft: [0.03, 0], ArrowRight: [-0.03, 0], ArrowUp: [0, 0.03], ArrowDown: [0, -0.03] }[e.key];
    if (!by) return;
    e.preventDefault();
    shift(by[0]!, by[1]!);
  };
  return (
    <>
      <div
        ref={stage}
        className="crop"
        role="group"
        tabIndex={0}
        aria-label="Posição da foto. Arraste ou use as setas."
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          last.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={move}
        onPointerUp={() => (last.current = null)}
        onPointerCancel={() => (last.current = null)}
        onKeyDown={nudge}
      >
        <img src={photo.url} alt="" draggable={false} style={{ width: `${w * 100}%`, height: `${h * 100}%`, left: `${-(w - 1) * place.x * 100}%`, top: `${-(h - 1) * place.y * 100}%` }} />
      </div>
      <label>
        Aproximar
        <input type="range" min={1} max={4} step={0.02} value={place.zoom} onChange={(e) => onPlace({ ...place, zoom: Number(e.target.value) })} />
      </label>
    </>
  );
}

function cut(from: HTMLCanvasElement, place: Place): Promise<Blob | null> {
  const { width, height } = from;
  const side = Math.min(width, height) / place.zoom;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIDE;
  canvas.getContext("2d")!.drawImage(from, (width - side) * place.x, (height - side) * place.y, side, side, 0, 0, SIDE, SIDE);
  return new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.86));
}

type Current = { image: string | null; /** A foto de agora foi posta no app, e não veio do Google. */ ownPhoto?: boolean; accountPhoto?: string | null };

/** O que foi escolhido no lugar da foto de agora. Nada muda até o formulário ser enviado com fill. */
export function usePhoto({ image, ownPhoto = false, accountPhoto = null }: Current) {
  const [photo, setPhoto] = useState<{ canvas: HTMLCanvasElement; url: string } | null>(null);
  const [place, setPlace] = useState<Place>({ x: 0.5, y: 0.5, zoom: 1 });
  const [removed, setRemoved] = useState(false);
  /** Personagem escolhido agora, ou ACCOUNT_PHOTO. */
  const [character, setCharacter] = useState("");
  const [error, setError] = useState("");
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const choose = (next: { character?: string; removed?: boolean }) => {
    setPhoto(null);
    setCharacter(next.character ?? "");
    setRemoved(next.removed ?? false);
  };
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    try {
      const canvas = await openPhoto(file, 1400);
      if (!alive.current) return;
      choose({});
      setPhoto({ canvas, url: canvas.toDataURL("image/jpeg", 0.85) });
      setPlace({ x: 0.5, y: 0.5, zoom: 1 });
    } catch {
      setError("Essa foto não abriu. Tente outra.");
    }
  };
  /** Põe a escolha no formulário, do jeito que as ações leem. */
  const fill = async (form: FormData) => {
    form.delete("file");
    if (photo) {
      const blob = await cut(photo.canvas, place);
      if (!blob) throw new Error("A foto não abriu.");
      form.set("photo", blob, "foto.jpg");
    } else if (character) form.set("character", character);
    else if (removed) form.set("noPhoto", "1");
  };
  return { image, ownPhoto, accountPhoto, photo, place, setPlace, removed, character, error, choose, pick, fill };
}

type Photo = ReturnType<typeof usePhoto>;
const urlOf = (f: Photo, id: string) => (id === ACCOUNT_PHOTO ? f.accountPhoto! : characterUrl(id));

/** A foto de agora, com trocar e tirar. */
export function PhotoField({ name, photo: f, tone }: { name: string; photo: Photo; tone?: "account" | "saved" | "outside" }) {
  const { image, photo, character, removed, ownPhoto, accountPhoto } = f;
  return (
    <>
      {photo ? (
        <Crop photo={photo} place={f.place} onPlace={f.setPlace} />
      ) : (
        <div className="crop-now">
          <Avatar name={name} image={character ? urlOf(f, character) : removed ? (ownPhoto ? accountPhoto : null) : image} tone={tone} />
        </div>
      )}
      <label className="button quiet file">
        {photo || image ? "Trocar a foto" : "Escolher uma foto"}
        <input
          type="file"
          name="file"
          accept="image/*"
          onChange={(e) => {
            void f.pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {(photo || character || (image && !removed)) && (
        <button type="button" className="link" onClick={() => f.choose({ removed: !photo && !character })}>
          {photo ? "Desistir desta foto" : character ? "Desistir da troca" : isCharacter(image) ? "Tirar o personagem" : "Tirar a foto"}
        </button>
      )}
      {removed && !character && !photo && <p className="hint">{ownPhoto && accountPhoto ? "Ao salvar, volta a foto da conta Google." : "Ao salvar, aparece a inicial do nome."}</p>}
      {f.error && (
        <p className="error" role="alert">
          {f.error}
        </p>
      )}
    </>
  );
}

/** Os personagens que servem de foto. */
export function Characters({ photo: f, legend }: { photo: Photo; legend: string }) {
  const { image, photo, character, removed, accountPhoto } = f;
  const [plain, setPlain] = useState(isPlain(image));
  const option = (id: string, label: string) => {
    const url = urlOf(f, id);
    const on = !photo && (character ? character === id : !removed && image === url);
    return (
      <button key={id} type="button" aria-label={label} aria-pressed={on} onClick={() => f.choose({ character: image === url ? "" : id })}>
        <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" />
      </button>
    );
  };
  return (
    <fieldset className="characters">
      <legend>{legend}</legend>
      {accountPhoto && (
        <div className="account-photo">
          {option(ACCOUNT_PHOTO, "Foto da conta Google")}
          <span aria-hidden>Foto do Google</span>
        </div>
      )}
      <div className="chips wrap" role="group" aria-label="Cores dos personagens">
        {[false, true].map((p) => (
          <button key={String(p)} type="button" aria-pressed={plain === p} onClick={() => setPlain(p)}>
            {p ? "Preto e branco" : "Coloridos"}
          </button>
        ))}
      </div>
      {CHARACTER_GROUPS.map((g) => (
        <div key={g.name} className="faces" role="group" aria-label={g.name}>
          {g.items.map((c) => option(plain ? PLAIN + c.id : c.id, c.name))}
        </div>
      ))}
    </fieldset>
  );
}
