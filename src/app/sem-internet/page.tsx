import type { Metadata } from "next";
import { Mark } from "@/components/mark";
import { OfflinePanel } from "@/components/offline-panel";
import { BackArrow } from "@/components/way-back";

export const metadata: Metadata = { title: "Usar sem internet | Minha estante" };

/** Abre também sem internet, no lugar de uma tela que não está guardada. Por isso não depende de quem entrou. */
export default function SemInternet() {
  return (
    <main className="screen offline-page">
      <div className="head block">
        <header className="top">
          <BackArrow href="/" />
          <span className="mark">
            <Mark />
          </span>
          <span />
        </header>
        <div className="headline">
          <h1>Sem internet</h1>
          <p>O que abre neste aparelho mesmo sem sinal</p>
        </div>
      </div>
      <OfflinePanel />
    </main>
  );
}
