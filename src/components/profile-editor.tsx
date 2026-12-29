"use client";

import { useEffect, useRef, useState, useTransition, type KeyboardEvent, type PointerEvent } from "react";
import { saveProfile } from "@/app/actions";
import { ACCOUNT_PHOTO, CHARACTER_GROUPS, characterUrl, isCharacter, isPlain, PLAIN } from "@/lib/characters";
import { openPhoto } from "@/lib/photo";
import { Avatar } from "./avatar";
import { useCloseSheet } from "./sheet";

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

type Props = { name: string; about: string; image: string | null; ownPhoto: boolean; accountPhoto: string | null };

/** Nome, foto e frase. Nada muda até tocar em Salvar. */
export function ProfileEditor({ name, about, image, ownPhoto, accountPhoto }: Props) {
  const close = useCloseSheet();
  const [photo, setPhoto] = useState<{ canvas: HTMLCanvasElement; url: string } | null>(null);
  const [place, setPlace] = useState<Place>({ x: 0.5, y: 0.5, zoom: 1 });
  const [removed, setRemoved] = useState(false);
  /** Personagem escolhido agora, ou ACCOUNT_PHOTO. */
  const [character, setCharacter] = useState("");
  const [plain, setPlain] = useState(isPlain(image));
  const [error, setError] = useState("");
  const [saving, start] = useTransition();
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    try {
      const canvas = await openPhoto(file, 1400);
      if (!alive.current) return;
      setPhoto({ canvas, url: canvas.toDataURL("image/jpeg", 0.85) });
      setPlace({ x: 0.5, y: 0.5, zoom: 1 });
      setRemoved(false);
      setCharacter("");
    } catch {
      setError("Essa foto não abriu. Tente outra.");
    }
  };
  const save = (form: FormData) =>
    start(async () => {
      setError("");
      form.delete("file");
      try {
        if (photo) {
          const blob = await cut(photo.canvas, place);
          if (!blob) throw new Error();
          form.set("photo", blob, "foto.jpg");
        } else if (character) form.set("character", character);
        else if (removed) form.set("noPhoto", "1");
        const result = await saveProfile(form);
        if (result.error) setError(result.error);
        else {
          setPhoto(null);
          setRemoved(false);
          setCharacter("");
          close?.();
        }
      } catch {
        setError("Não deu para salvar. Tente de novo.");
      }
    });

  const urlOf = (id: string) => (id === ACCOUNT_PHOTO ? accountPhoto! : characterUrl(id));
  const option = (id: string, label: string) => {
    const url = urlOf(id);
    const on = !photo && (character ? character === id : !removed && image === url);
    return (
      <button
        key={id}
        type="button"
        aria-label={label}
        aria-pressed={on}
        onClick={() => {
          setPhoto(null);
          setRemoved(false);
          setCharacter(image === url ? "" : id);
        }}
      >
        <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" />
      </button>
    );
  };

  return (
    <form
      className="form"
      onSubmit={(e) => {
        // Com action, o React limparia os campos quando desse erro.
        e.preventDefault();
        save(new FormData(e.currentTarget));
      }}
    >
      {photo ? (
        <Crop photo={photo} place={place} onPlace={setPlace} />
      ) : (
        <div className="crop-now">
          <Avatar name={name} image={character ? urlOf(character) : removed ? (ownPhoto ? accountPhoto : null) : image} />
        </div>
      )}
      <label className="button quiet file">
        {photo || image ? "Trocar a foto" : "Escolher uma foto"}
        <input
          type="file"
          name="file"
          accept="image/*"
          onChange={(e) => {
            void pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {(photo || character || (image && !removed)) && (
        <button type="button" className="link" onClick={() => (photo ? setPhoto(null) : character ? setCharacter("") : setRemoved(true))}>
          {photo ? "Desistir desta foto" : character ? "Desistir da troca" : isCharacter(image) ? "Tirar o personagem" : "Tirar a foto"}
        </button>
      )}
      {removed && !character && !photo && <p className="hint">{ownPhoto && accountPhoto ? "Ao salvar, volta a foto da conta Google." : "Ao salvar, aparece a inicial do nome."}</p>}
      <label>
        Nome
        <input name="name" defaultValue={name} required maxLength={80} autoComplete="name" />
      </label>
      <label>
        Sobre mim
        <textarea name="about" defaultValue={about} rows={3} maxLength={200} placeholder="O que gosta de ler, o livro da vida…" />
      </label>
      <fieldset className="characters">
        <legend>Ou um personagem no lugar da foto</legend>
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
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="button main sheet-save" disabled={saving}>
        {saving ? "Salvando…" : "Salvar"}
      </button>
    </form>
  );
}
