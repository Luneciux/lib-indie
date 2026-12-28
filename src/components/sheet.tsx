"use client";

import Link from "next/link";
import { createContext, useContext, useRef, useState, type ReactNode, type MouseEvent } from "react";

const CloseContext = createContext<(() => void) | null>(null);

/** Fecha o painel em que o componente está. Fora de um painel, não faz nada. */
export const useCloseSheet = () => useContext(CloseContext);

export type SheetItem = { label: string; hint?: string; danger?: boolean } & ({ href: string } | { panel: ReactNode });

type Props = {
  title: string;
  /** Conteúdo do botão que abre o painel. */
  trigger: ReactNode;
  triggerClass?: string;
  triggerLabel?: string;
  items?: SheetItem[];
  children?: ReactNode;
};

export const Dots = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3" />
  </svg>
);

/** Painel que sobe de baixo. Junta várias funções: tocar em uma abre a parte dela. */
export function Sheet({ title, trigger, triggerClass = "round", triggerLabel, items = [], children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [current, setCurrent] = useState<number | null>(null);
  const item = current === null ? null : items[current];

  const show = (e: MouseEvent<HTMLButtonElement>) => {
    // Aberta com mouse ou toque: ao fechar, o foco volta para o botão sem desenhar o contorno do teclado.
    setQuiet(e.detail > 0);
    setCurrent(null);
    setOpen(true);
    dialog.current?.showModal();
  };
  const close = () => dialog.current?.close();

  return (
    <>
      <button type="button" className={triggerClass} aria-label={triggerLabel} aria-haspopup="dialog" data-quiet={quiet || undefined} onClick={show} onBlur={() => !dialog.current?.open && setQuiet(false)}>
        {trigger}
      </button>
      <dialog
        ref={dialog}
        className="sheet"
        aria-label={title}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === dialog.current && close()}
      >
        {open && (
          <CloseContext.Provider value={close}>
            <div className="sheet-body">
              <header>
                {item ? (
                  <button type="button" className="round" aria-label="Voltar" onClick={() => setCurrent(null)}>
                    <svg viewBox="0 0 24 24" aria-hidden>
                      <path d="M15 5l-7 7 7 7" />
                    </svg>
                  </button>
                ) : null}
                <h2>{item ? item.label : title}</h2>
                <button type="button" className="round" aria-label="Fechar" onClick={close}>
                  <svg viewBox="0 0 24 24" aria-hidden>
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </header>
              {item && "panel" in item ? (
                item.panel
              ) : (
                <>
                  {children}
                  {items.length > 0 && (
                    <ul className="menu">
                      {items.map((i, index) => {
                        const content = (
                          <>
                            <span>
                              {i.label}
                              {i.hint && <small>{i.hint}</small>}
                            </span>
                            <svg viewBox="0 0 24 24" aria-hidden>
                              <path d="M9 5l7 7-7 7" />
                            </svg>
                          </>
                        );
                        return (
                          <li key={i.label}>
                            {"href" in i ? (
                              <Link href={i.href} onClick={close}>
                                {content}
                              </Link>
                            ) : (
                              <button type="button" className={i.danger ? "danger" : undefined} onClick={() => setCurrent(index)}>
                                {content}
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </>
              )}
            </div>
          </CloseContext.Provider>
        )}
      </dialog>
    </>
  );
}
