import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Política de Privacidade | Minha estante" };

export default function Privacidade() {
  return (
    <main className="legal">
      <h1>Política de Privacidade</h1>
      <p>Minha estante é um app pequeno, gratuito e sem anúncios, para organizar livros de casa. Vale desde 28 de dezembro de 2026.</p>

      <h2>O que o app guarda</h2>
      <ul>
        <li>Seu nome e e-mail. Se você entra com o Google, também a foto do perfil e os códigos de acesso que o Google envia no login.</li>
        <li>Se você cria uma senha, só uma versão embaralhada dela, que não dá para ler.</li>
        <li>O endereço IP e o navegador de cada acesso à conta, para manter a sessão segura.</li>
        <li>Seus livros, anotações, empréstimos, família, amigos e convites.</li>
        <li>O nome, o contato e o endereço de quem pegou um livro, se você preencher. Avise a pessoa antes de anotar os dados dela.</li>
      </ul>

      <h2>Dados do Google</h2>
      <p>Do Google, o app pede apenas nome, e-mail e foto do perfil, e usa isso só para criar sua conta e identificar você para sua família e seus amigos. Ele não acessa seus e-mails, arquivos nem contatos.</p>

      <h2>Quem vê o quê</h2>
      <ul>
        <li>Sua família no app vê seus livros, as anotações e os dados dos empréstimos.</li>
        <li>Seus amigos no app veem seus livros e se estão livres, mas não com quem estão.</li>
        <li>Quem pega um livro pela conta vê o seu nome, o livro e o prazo.</li>
        <li>Quem abre um convite seu vê o seu nome e, no convite de família, o nome dela.</li>
        <li>Quem administra o app tem acesso ao banco de dados para fazer manutenção.</li>
      </ul>
      <p>Seus dados não são vendidos nem usados para publicidade.</p>

      <h2>Serviços usados</h2>
      <ul>
        <li>Vercel hospeda o app e Neon guarda o banco de dados. Os dois podem manter os dados fora do Brasil.</li>
        <li>Open Library e Google Livros recebem o título, autor ou ISBN buscado. As capas são carregadas direto desses sites.</li>
        <li>Na importação por foto, você envia a foto por conta própria para a IA que escolher. O app não recebe a foto.</li>
      </ul>

      <h2>Cookies</h2>
      <p>O app usa apenas os cookies necessários para o login.</p>

      <h2>Apagar seus dados</h2>
      <p>Você pode apagar cada livro, com o histórico dele, dentro do app. Para ver, corrigir ou apagar sua conta inteira, escreva para o e-mail de suporte que aparece na tela de login do Google, ao tocar no nome do app, ou fale com quem convidou você. Os dados ficam guardados até você apagar ou pedir.</p>

      <p>
        <Link href="/termos">Termos de Serviço</Link> · <Link href="/entrar">Voltar para o app</Link>
      </p>
    </main>
  );
}
