"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="welcome">
      <h1>Algo deu errado</h1>
      <p>Seus livros continuam guardados. Tente carregar de novo.</p>
      <button className="button main" onClick={reset}>
        Tentar de novo
      </button>
    </main>
  );
}
