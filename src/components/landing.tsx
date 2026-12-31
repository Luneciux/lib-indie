import Link from "next/link";
import type { CSSProperties } from "react";
import { BADGES } from "@/lib/badges";
import { characterUrl, CHARACTERS } from "@/lib/characters";
import { formatDay } from "@/lib/dates";
import { idOf, latestNews } from "@/lib/news";
import { Avatar } from "./avatar";
import { Cover } from "./cover";
import { FeatureGroups } from "./feature-groups";
import { Face, RaffleFace } from "./home-faces";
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

/** Um placar inventado para o desenho da disputa. */
const PLAYERS = [
  { name: "Bia", character: "chapado-coruja", points: 320, detail: "4 livros e 2 quizzes" },
  { name: "Você", character: "polvo-dj", points: 285, detail: "3 livros e 3 quizzes" },
  { name: "Vô Tião", character: "engracado-banana", points: 190, detail: "2 livros e 1 quiz" },
];

const WEEKS = ["Vidas Secas", "Dom Casmurro", "Torto Arado", "Capitães da Areia"];

/** Salmo 23.6, na Bíblia Livre, com a palavra do meio no original, como em bible-words.ts. */
const VERSE = ["Certamente o bem e a beneficência me ", "seguirão", " todos os dias de minha vida; e habitarei na casa do SENHOR para sempre."] as const;
const WORD = { word: "רדף", sound: "radáf", language: "hebraico", means: "perseguir, ir atrás" };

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
          <p>Fotografe as lombadas e mande para a IA que você já usa, com o pedido pronto do app. Cole a resposta aqui e confira livro por livro: arraste para a direita e ele entra, para a esquerda e ele sai.</p>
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
          <p>Marque quem levou e até quando. A capa mostra quem está com o livro e quanto falta para ele voltar. Quer um da família ou de um amigo? Peça pelo app, e o dono recebe o aviso.</p>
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
          <h2>Não sabe o que ler? Sorteie</h2>
          <p>A tela inicial traz a leitura de hoje, a sua sequência e um sorteio entre os livros que você tem e ainda não leu.</p>
        </div>
        <div className="art art-faces" aria-hidden>
          <Face card={{ kind: "hoje", planId: "", plan: "", lines: ["Dom Casmurro, até a página 96"], more: 0, done: 2, total: 3 }} />
          <RaffleFace kind="sorteio" books={[]} state="fechado" />
          <Face card={{ kind: "sequencia", days: 12, today: true }} />
        </div>
      </section>

      <section className="feature">
        <div>
          <h2>O ano inteiro em um plano</h2>
          <p>Escolha um ritmo, como um livro por semana. O app olha as páginas de cada livro e diz quanto ler por dia. Atrasou? Ele refaz a conta.</p>
        </div>
        <div className="art art-plan" aria-hidden>
          <div className="plan-sheet">
            <b>Um livro por semana</b>
            <small>Hoje: 32 páginas</small>
            <ol>
              {WEEKS.map((t, i) => (
                <li key={t} className={["done", "now"][i]}>
                  <C title={t} />
                  <i />
                  <small>Sem. {i + 1}</small>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="feature">
        <div>
          <h2>Um pouco por dia, e a sequência cresce</h2>
          <p>Marque o dia em que você leu e ponha uma meta no livro: ele vira uma trilha de capítulos. As badges vão chegando, e quem lê tudo e passa nos quizzes platina o livro.</p>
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
          <h2>Quem lê mais nesta família?</h2>
          <p>
            Crie uma disputa e escolha o que vale ponto: páginas, livros, capítulos ou o quiz de cada livro. Cada um entra com a sua foto ou com um dos {CHARACTERS.length} personagens.
          </p>
        </div>
        <div className="art art-game" aria-hidden>
          <ol className="ranking">
            {PLAYERS.map((p, i) => (
              <li key={p.name} className={p.name === "Você" ? "me" : undefined}>
                <span className={`place p${i + 1}`}>{i + 1}</span>
                <Avatar name={p.name} image={characterUrl(p.character)} />
                <span className="who">
                  <b>{p.name}</b>
                  <small>
                    {p.points} pontos, {p.detail}
                  </small>
                  <i style={{ width: `${(p.points / PLAYERS[0]!.points) * 100}%` }} />
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="feature">
        <div>
          <h2>Terminou? Conte em um áudio</h2>
          <p>Grave o que achou e responda perguntas rápidas. Sai uma nota, e os livros da casa vão ganhando a nota da família. O áudio fica guardado, para ouvir de novo.</p>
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
          <h2>A Bíblia, para ler e entender</h2>
          <p>Leia em tela cheia, com busca, grifos e notas. Toque em uma palavra pontilhada para ver o hebraico, o aramaico ou o grego. E siga um plano pronto, como o Bíblia 365, o M&apos;Cheyne ou a ordem dos acontecimentos.</p>
        </div>
        <div className="art art-bible">
          <p>
            <small>Salmo 23.6</small>
            {VERSE[0]}
            <u>{VERSE[1]}</u>
            {VERSE[2]}
          </p>
          <div>
            <p>
              <b lang="he" dir="rtl">
                {WORD.word}
              </b>
              <em>{WORD.sound}</em>
              <small>{WORD.language}</small>
            </p>
            <p>{WORD.means}</p>
          </div>
          <small>Bíblia Livre, CC BY 3.0 BR</small>
        </div>
      </section>

      <section className="feature">
        <div>
          <h2>O seu ano de leitura nos stories</h2>
          <p>A retrospectiva junta os livros do mês ou do ano em imagens ou em vídeo, no tamanho certo para postar.</p>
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
          {latestNews().map((n) => (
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
