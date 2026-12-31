import Link from "next/link";
import type { CSSProperties } from "react";
import { BADGES } from "@/lib/badges";
import { formatDay } from "@/lib/dates";
import { idOf, NEWS } from "@/lib/news";
import { Cover } from "./cover";
import { FeatureGroups } from "./feature-groups";
import { InstallCard } from "./install-app";
import { Lent } from "./lent";
import { Mark } from "./mark";
import { Medal } from "./medal";
import { Orbit, RING } from "./orbit";

const book = (title: string) => RING.find((b) => b.title === title)!;
const C = ({ title }: { title: string }) => {
  const b = book(title);
  return <Cover title={b.title} author={b.author} url={b.url} />;
};

/** Semanas de leitura inventadas para o desenho, de 0 a 4 por dia. */
const DAYS = "0102130201324120313402243143424344342444";

/** Apresentação do app, para quem ainda não entrou. */
export function Landing() {
  return (
    <main className="landing">
      <header className="landing-top">
        <span className="mark">
          <Mark />
        </span>
        <Link href="/entrar" className="button quiet small">
          Entrar
        </Link>
      </header>

      <section className="hero">
        <div>
          <h1>A biblioteca da sua casa, no bolso</h1>
          <p>Seus livros de papel em uma estante bonita. Veja o que você tem, com quem está cada um e o que a família achou.</p>
          <div className="hero-actions">
            <Link href="/entrar" className="button main">
              Montar a minha estante
            </Link>
          </div>
          <small>Grátis e sem anúncios.</small>
        </div>
        <Orbit />
      </section>

      <section className="feature">
        <div>
          <h2>Uma foto, e a prateleira entra</h2>
          <p>Fotografe as lombadas e uma IA monta a lista. Você confere livro por livro: arraste para a direita e ele entra, para a esquerda e ele sai.</p>
        </div>
        <div className="art art-swipe" aria-hidden>
          <span className="art-card back">
            <C title="Dom Casmurro" />
          </span>
          <span className="art-card front">
            <C title="Capitães da Areia" />
            <i>Entra</i>
          </span>
        </div>
      </section>

      <section className="feature">
        <div>
          <h2>Emprestou? Você sabe com quem está</h2>
          <p>Marque quem levou e até quando. A capa mostra quem está com o livro e quanto falta para ele voltar.</p>
        </div>
        <div className="art art-shelf" aria-hidden>
          {["Vidas Secas", "A Hora da Estrela", "O Pequeno Príncipe"].map((t, i) => (
            <span key={t} className={i === 1 ? "tile away" : "tile"}>
              <C title={t} />
              {i === 1 && <Lent name="Bia" note="volta em 5 dias" spent={0.6} />}
            </span>
          ))}
        </div>
      </section>

      <section className="feature">
        <div>
          <h2>Três casas, uma biblioteca só</h2>
          <p>Cada casa da família leva os livros dela. Tem dois exemplares do mesmo? O app mostra em qual casa está cada um. E, se você quiser só o seu catálogo, nem precisa de casa.</p>
        </div>
        <svg className="art art-family" viewBox="0 0 320 200" aria-hidden>
          {[50, 160, 270].map((x, i) => (
            <g key={x} style={{ "--i": i } as CSSProperties}>
              <path pathLength={1} d={`M160 50C160 95 ${x} 85 ${x} 122`} />
              <rect x={x - 27} y={122} width={54} height={54} rx={18} className={`h${i}`} />
              <path className="roof" d={`M${x - 12} 150l12-11 12 11M${x - 9} 148v14h18v-14`} />
            </g>
          ))}
          <rect x={95} y={10} width={130} height={42} rx={21} className="root" />
          <text x={160} y={37} textAnchor="middle">
            Família
          </text>
        </svg>
      </section>

      <section className="feature">
        <div>
          <h2>Terminou? Conte em um áudio</h2>
          <p>Grave o que achou e responda perguntas rápidas. Sai uma nota, e os livros da casa vão ganhando a nota da família.</p>
        </div>
        <div className="art art-review" aria-hidden>
          <C title="Torto Arado" />
          <span className="wave">
            {Array.from({ length: 18 }, (_, i) => (
              <i key={i} style={{ "--i": i } as CSSProperties} />
            ))}
          </span>
          <b className="big-score">9,2</b>
        </div>
      </section>

      <section className="feature">
        <div>
          <h2>Um pouco por dia, com a família junto</h2>
          <p>Faça check-in quando ler, siga uma meta por livro e crie disputas com as suas regras. A sequência cresce, e as badges vão chegando.</p>
        </div>
        <div className="art art-days" aria-hidden>
          <span className="landing-days">
            {[...DAYS].map((level, i) => (
              <i key={i} className="square" data-level={level} style={{ "--i": i } as CSSProperties} />
            ))}
          </span>
          <span className="won">
            {["sequencia", "livros", "cedo"].map((id) => {
              const { icon, tone } = BADGES.find((b) => b.id === id)!;
              return <Medal key={id} icon={icon} tone={tone} />;
            })}
          </span>
        </div>
      </section>

      <section className="feature">
        <div>
          <h2>O seu ano de leitura nos stories</h2>
          <p>A retrospectiva junta os livros do mês ou do ano em imagens prontas para postar.</p>
        </div>
        <div className="art art-retro" aria-hidden>
          <span className="wrapped">
            <i />
            <span>
              <small>Eu li</small>
              <b>24</b>
              <small>livros</small>
            </span>
            <span className="wrapped-fan">
              <C title="Vidas Secas" />
              <C title="Torto Arado" />
              <C title="Dom Casmurro" />
            </span>
          </span>
        </div>
      </section>

      <section className="all-features" id="funcoes">
        <h2>Tudo o que o app faz</h2>
        <FeatureGroups />
      </section>

      <section className="latest">
        <h2>Chegou agora</h2>
        <ul>
          {NEWS.filter((n) => n.href !== "/novidades")
            .slice(0, 3)
            .map((n) => (
              <li key={idOf(n)} className="card">
                <b>{n.title}</b>
                <span>{n.text}</span>
                <small>{formatDay(n.day)}</small>
              </li>
            ))}
        </ul>
        <Link href="/novidades" className="button quiet">
          Ver todas as novidades
        </Link>
      </section>

      <InstallCard />

      <section className="closing">
        <h2>Comece por uma prateleira</h2>
        <Link href="/entrar" className="button main">
          Criar a minha conta
        </Link>
        <p className="hint">
          <Link href="/novidades">Novidades</Link> · <Link href="/privacidade">Privacidade</Link> · <Link href="/termos">Termos</Link>
        </p>
      </section>
    </main>
  );
}
