import Link from "next/link";

export default function NotFound() {
  return (
    <main className="welcome">
      <h1>Não achei essa página</h1>
      <p>O livro pode ter sido apagado, ou ele é de alguém que não está na sua família.</p>
      <Link href="/" className="button main">
        Voltar para a estante
      </Link>
    </main>
  );
}
