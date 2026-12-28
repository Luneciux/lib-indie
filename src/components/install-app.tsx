"use client";

import { useEffect, useState } from "react";

type InstallEvent = Event & { prompt: () => Promise<{ outcome: "accepted" | "dismissed" }> };
declare global {
  interface Window {
    /** Guardado pelo script do layout: o navegador avisa uma vez só, às vezes antes de o React carregar. */
    installEvent?: InstallEvent | null;
  }
}

type State = "loading" | "installed" | "ready" | "ios" | "manual";
const HIDDEN = "instalar-escondido";

function useInstall() {
  const [state, setState] = useState<State>("loading");
  useEffect(() => {
    const check = () => {
      const standalone = matchMedia("(display-mode: standalone)").matches || ("standalone" in navigator && navigator.standalone === true);
      const apple = /iPhone|iPad|iPod/.test(navigator.userAgent);
      setState(standalone ? "installed" : window.installEvent ? "ready" : apple ? "ios" : "manual");
    };
    const done = () => {
      window.installEvent = null;
      setState("installed");
    };
    check();
    addEventListener("installready", check);
    addEventListener("appinstalled", done);
    return () => {
      removeEventListener("installready", check);
      removeEventListener("appinstalled", done);
    };
  }, []);

  const install = async () => {
    const event = window.installEvent;
    if (!event) return;
    // O navegador só deixa usar cada aviso uma vez.
    window.installEvent = null;
    const { outcome } = await event.prompt();
    setState(outcome === "accepted" ? "installed" : "manual");
  };
  return { state, install };
}

/** Botão de instalar ou, onde o navegador não oferece um, o caminho pelo menu dele. */
export const InstallSteps = () => <Steps {...useInstall()} />;

function Steps({ state, install }: ReturnType<typeof useInstall>) {
  if (state === "loading") return null;
  if (state === "installed") return <p>O app já está instalado neste aparelho. Procure o ícone Estante na tela inicial.</p>;
  if (state === "ready")
    return (
      <button type="button" className="button main" onClick={install}>
        Instalar app
      </button>
    );
  return (
    <p>
      {state === "ios"
        ? "No Safari, toque em Compartilhar e depois em Adicionar à Tela de Início."
        : "No Chrome, toque nos três pontos do navegador e depois em Instalar app ou Adicionar à tela inicial. Se você abriu por outro app, como o WhatsApp, abra antes no Chrome."}
    </p>
  );
}

/** Convite no início. Some depois de instalar ou de tocar em "Agora não". */
export function InstallCard() {
  const installer = useInstall();
  const { state } = installer;
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    try {
      setHidden(localStorage.getItem(HIDDEN) !== null);
    } catch {
      setHidden(false);
    }
  }, []);
  if (hidden || state === "loading" || state === "installed") return null;

  const hide = () => {
    setHidden(true);
    try {
      localStorage.setItem(HIDDEN, "1");
    } catch {
      // Sem armazenamento, o convite volta na próxima visita.
    }
  };
  return (
    <section className="card install">
      <img src="/icon-192.png" alt="" width={52} height={52} />
      <div>
        <h2>Use como app no celular</h2>
        <p className="hint">Abre em tela cheia, sem a barra do navegador.</p>
      </div>
      <Steps {...installer} />
      <button type="button" className="link" onClick={hide}>
        Agora não
      </button>
    </section>
  );
}
