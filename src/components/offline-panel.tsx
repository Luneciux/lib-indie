"use client";

import { useEffect, useState } from "react";
import { canSave, isInstalled, lastSaved, offlineOwner, readerOf, saveAll, savedPages, type Saved } from "@/lib/offline";
import { listPdfs, type StoredPdf } from "@/lib/pdf-store";
import { savedWhen } from "@/lib/saved-when";
import { InstallSteps } from "./install-app";

const NAMES: [path: string, label: string][] = [
  ["/", "Início"],
  ["/biblia/ler", "Ler a Bíblia"],
  ["/planos", "Planos de leitura"],
  ["/buscar", "Todos os livros"],
  ["/listas", "Minhas listas"],
  ["/emprestados", "Emprestados"],
  ["/familia", "Família"],
  ["/perfil", "Perfil"],
  ["/pomodoro", "Pomodoro"],
];

type Look = { installed: boolean; able: boolean; missed: boolean; owner: boolean; saved: Saved | null; screens: typeof NAMES; pdfs: { href: string; name: string }[] };

async function look(): Promise<Look> {
  const [pages, pdfs] = await Promise.all([savedPages().catch((): string[] => []), listPdfs().catch((): StoredPdf[] => [])]);
  return {
    installed: isInstalled(),
    able: canSave(),
    missed: new URLSearchParams(location.search).has("de"),
    owner: offlineOwner() !== null,
    saved: lastSaved(),
    screens: NAMES.filter(([path]) => pages.includes(path)),
    pdfs: pdfs.filter((p) => pages.includes(readerOf(p.bookId))).sort((a, b) => b.openedAt - a.openedAt).map((p) => ({ href: readerOf(p.bookId), name: p.name.replace(/\.pdf$/i, "") })),
  };
}

// Links comuns, e não os do Next: sem internet, a tela vem inteira do aparelho.
const List = ({ items }: { items: { href: string; name: string }[] }) => (
  <ul className="saved-list">
    {items.map(({ href, name }) => (
      <li key={href}>
        <a href={href}>
          {name}
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M9 5l7 7-7 7" />
          </svg>
        </a>
      </li>
    ))}
  </ul>
);

export function OfflinePanel() {
  const [now, setNow] = useState<Look | null>(null);
  const [step, setStep] = useState<{ done: number; of: number } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => void look().then(setNow), []);
  if (!now) return null;

  const save = async () => {
    setError("");
    setStep({ done: 0, of: 1 });
    try {
      const saved = await saveAll(true, (done, of) => setStep({ done, of }));
      if (!saved) setError("Entre na sua conta para guardar a sua estante.");
      else if (saved.missing) setError("Uma parte não baixou. Tente de novo com uma internet melhor.");
    } catch {
      setError("Não deu para baixar. Confira a internet e tente de novo.");
    }
    setStep(null);
    setNow(await look());
  };

  const ready = now.screens.length > 0;
  return (
    <>
      {now.missed && (
        <p className="card" role="status">
          A tela que você abriu não está guardada neste aparelho. {ready ? "Estas abrem agora:" : now.owner ? "Volte quando tiver internet." : "Para entrar na conta, precisa de internet."}
        </p>
      )}
      {ready && (
        <section className="card">
          <h2>Guardado neste aparelho</h2>
          <List items={now.screens.map(([href, name]) => ({ href, name }))} />
        </section>
      )}
      {now.pdfs.length > 0 && (
        <section className="card">
          <h2>PDFs</h2>
          <List items={now.pdfs} />
        </section>
      )}
      {!now.able ? (
        <p className="card">Este navegador não guarda o app para usar sem internet.</p>
      ) : now.installed || ready ? (
        <section className="card">
          <h2>Atualizar o que está guardado</h2>
          <p>
            {now.saved ? `Guardado ${savedWhen(now.saved.at)}. ` : ""}O app atualiza sozinho quando você abre com internet. Antes de uma viagem, toque aqui para garantir.
          </p>
          {step ? (
            <progress max={step.of || 1} value={step.done} aria-label="Baixando" />
          ) : (
            <button type="button" className="button main" onClick={save}>
              Guardar agora
            </button>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <p className="hint">Sem internet dá para ler e consultar. Para emprestar, avaliar ou adicionar livros, precisa de sinal. Só a leitura da Bíblia marcada como lida espera e vai depois.</p>
        </section>
      ) : (
        <section className="card">
          <h2>Instale o app para usar sem internet</h2>
          <p>Depois de instalar, abra pelo ícone uma vez com internet, já com a sua conta. Ele guarda a sua estante, os planos e os PDFs.</p>
          <InstallSteps />
        </section>
      )}
    </>
  );
}
