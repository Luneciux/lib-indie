"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { canSave, isInstalled, keepVisited, OFFLINE_PAGE, saveAll, sendWaiting } from "@/lib/offline";
import { savedWhen } from "@/lib/saved-when";

/** Quando esta tela foi guardada, se ela veio do aparelho e não da internet. */
const copyTime = () => Number(document.documentElement.dataset.saved) || null;

/** Sem internet, cada tela abre do zero. O aviso vale uma vez, e não em toda troca de tela. */
function firstTime() {
  try {
    if (sessionStorage.getItem("offline-avisado")) return false;
    sessionStorage.setItem("offline-avisado", "1");
  } catch {
    // Sem armazenamento, o aviso aparece de novo.
  }
  return true;
}

/** Guarda as telas do app instalado e avisa quando a pessoa está vendo uma cópia. Fica uma vez só, no layout. */
export function Offline() {
  const path = usePathname();
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [back, setBack] = useState(false);

  useEffect(() => {
    const saved = copyTime();
    // A tela de uso sem internet é a mesma para todos e não precisa do aviso.
    if (saved && location.pathname !== OFFLINE_PAGE && firstTime()) {
      setNotice(`Sem internet. Esta tela foi guardada ${savedWhen(saved)}.`);
      const timer = setTimeout(() => setNotice(null), 6000);
      return () => clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    if (!isInstalled() || !canSave()) return;
    const sync = async () => {
      if (document.visibilityState === "hidden" || !navigator.onLine) return;
      if (await sendWaiting()) router.refresh();
      // Depois da tela, para não disputar a internet com ela.
      await saveAll();
    };
    const run = () => void sync().catch((error: unknown) => console.warn("Uso sem internet:", error));
    const online = () => {
      if (copyTime()) setBack(true);
      run();
    };
    const timer = setTimeout(run, 4000);
    addEventListener("online", online);
    document.addEventListener("visibilitychange", run);
    return () => {
      clearTimeout(timer);
      removeEventListener("online", online);
      document.removeEventListener("visibilitychange", run);
    };
  }, [router]);

  useEffect(() => {
    if (!isInstalled() || !canSave() || copyTime()) return;
    const timer = setTimeout(() => void keepVisited(path).catch((error: unknown) => console.warn("Tela não guardada:", error)), 3000);
    return () => clearTimeout(timer);
  }, [path]);

  if (back)
    return (
      <p className="offline-note" role="status">
        A internet voltou.
        <button type="button" className="link" onClick={() => location.reload()}>
          Atualizar
        </button>
      </p>
    );
  return notice ? (
    <p className="offline-note" role="status">
      {notice}
    </p>
  ) : null;
}
