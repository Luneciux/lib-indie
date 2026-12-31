import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Termos de Serviço | Minha estante" };

export default function Termos() {
  return (
    <main className="legal">
      <h1>Termos de Serviço</h1>
      <p>Ao usar o app Minha estante, você concorda com estes termos. Valem desde 29 de dezembro de 2026.</p>

      <h2>O que é o app</h2>
      <p>Um app gratuito para organizar seus livros e anotar para quem você emprestou. Ele não vende livros e não participa dos empréstimos: devoluções, perdas e danos são combinados entre as pessoas.</p>

      <h2>Sua parte</h2>
      <ul>
        <li>Cuide do acesso à sua conta.</li>
        <li>Cadastre só informações suas ou que você tem permissão para anotar, como o endereço de quem pegou um livro.</li>
        <li>As resenhas e avaliações são de quem publica. Se você usar uma IA de fora, leia o que ela escreveu antes de publicar, porque ela pode errar.</li>
        <li>Não use o app para prejudicar outras pessoas nem para tentar acessar dados que não são seus.</li>
      </ul>

      <h2>Disponibilidade</h2>
      <p>O app é um projeto pessoal, oferecido como está. Ele pode ficar fora do ar, mudar ou ser encerrado, então não o use como única cópia de informações importantes. Contas que desrespeitem estes termos podem ser removidas.</p>

      <h2>Mudanças</h2>
      <p>Se estes termos mudarem, a nova versão e a data dela aparecem nesta página.</p>

      <p>
        <Link href="/privacidade">Política de Privacidade</Link> · <Link href="/entrar">Voltar para o app</Link>
      </p>
    </main>
  );
}
