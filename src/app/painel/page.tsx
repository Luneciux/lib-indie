import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { Avatar } from "@/components/avatar";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { aiEnabled } from "@/lib/ai";
import { formatDay, formatSeen } from "@/lib/dates";
import { ResetLink } from "@/components/reset-link";
import { Dots, Sheet } from "@/components/sheet";
import { withPassword } from "@/lib/reset-link";
import { requireUser } from "@/lib/session";
import { FREE_SPACE, getUsage, isAdmin } from "@/lib/usage";

export const metadata = { title: "Painel de uso" };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const megas = (bytes: number) => `${Math.round(bytes / 1024 / 1024)} MB`;
const AI = { texto: "IA de fotos e notas", voz: "IA de áudio" };
const SERVICES = [
  { name: "Vercel", what: "acessos e tráfego", href: "https://vercel.com/dashboard/usage" },
  { name: "Neon", what: "banco de dados", href: "https://console.neon.tech" },
  { name: "Groq", what: "IA", href: "https://console.groq.com/settings/limits" },
];

/** O uso do app, só para quem cuida dele. */
export default async function Painel() {
  const user = await requireUser("/painel");
  const db = getDb();
  if (!(await isAdmin(db, user.id))) notFound();
  const [usage, passwords] = await Promise.all([getUsage(db), withPassword(db)]);
  const top = Math.max(1, ...usage.daily.map((d) => d.n));
  const most = Math.max(1, ...usage.features.map((f) => f.n));
  const tiles = [
    { label: usage.accounts === 1 ? "conta" : "contas", n: usage.accounts },
    { label: "usaram em 7 dias", n: usage.active },
    { label: usage.books === 1 ? "livro" : "livros", n: usage.books },
    { label: usage.lent === 1 ? "emprestado agora" : "emprestados agora", n: usage.lent },
  ];

  return (
    <Screen block back="/" title="Painel de uso" tagline="Só você vê. Os dados de teste não contam.">
      <div className="panel">
        <ul className="stats">
          {tiles.map((t) => (
            <li key={t.label} className="card">
              <b>{t.n.toLocaleString("pt-BR")}</b>
              <small>{t.label}</small>
            </li>
          ))}
        </ul>

        <section className="card">
          <h2>Pessoas por dia</h2>
          <ol className="columns" style={{ "--top": top } as CSSProperties}>
            {usage.daily.map(({ day, n }, i) => (
              <li key={day} tabIndex={0} aria-label={`${formatDay(day)}: ${plural(n, "pessoa", "pessoas")}`}>
                <span className="tip" aria-hidden>
                  {`${day.slice(8)}/${day.slice(5, 7)}: ${plural(n, "pessoa", "pessoas")}`}
                </span>
                {n > 0 && <i style={{ "--n": n } as CSSProperties} aria-hidden />}
                {(usage.daily.length - 1 - i) % 3 === 0 && <small aria-hidden>{`${day.slice(8)}/${day.slice(5, 7)}`}</small>}
              </li>
            ))}
          </ol>
          <p className="hint">Quem abriu o app em cada um dos últimos 14 dias. O maior dia teve {plural(Math.max(...usage.daily.map((d) => d.n)), "pessoa", "pessoas")}.</p>
        </section>

        <section className="card">
          <h2>O que mais usam</h2>
          <dl className="bars">
            {usage.features.map((f) => (
              <div key={f.label}>
                <dt>{f.label}</dt>
                <dd>
                  {f.n > 0 && <i style={{ "--share": f.n / most } as CSSProperties} aria-hidden />}
                  {f.n.toLocaleString("pt-BR")}
                </dd>
              </div>
            ))}
          </dl>
          <p className="hint">Nos últimos 30 dias.</p>
        </section>

        <section className="card">
          <h2>Limites grátis</h2>
          <ul className="limits">
            <li>
              <span>Espaço do banco</span>
              <small>
                {megas(usage.bytes)} de 1 GB
              </small>
              <progress value={usage.bytes} max={FREE_SPACE} aria-label="Espaço usado do banco" />
            </li>
            {usage.quotas.map((q) => (
              <li key={q.kind}>
                <span>{AI[q.kind]}</span>
                <small>
                  {q.limit - q.remaining} de {q.limit} pedidos, {formatSeen(q.at)}
                </small>
                <progress value={q.limit - q.remaining} max={q.limit} aria-label={`Pedidos usados: ${AI[q.kind]}`} />
              </li>
            ))}
          </ul>
          {aiEnabled() && usage.quotas.length === 0 && <p className="hint">O limite da IA aparece aqui depois do primeiro uso.</p>}
          <p className="hint">
            O resto fica no site de cada serviço:{" "}
            {SERVICES.map((s, i) => (
              <span key={s.name}>
                {i > 0 && ", "}
                <a href={s.href} target="_blank" rel="noreferrer">
                  {s.name}
                </a>{" "}
                ({s.what})
              </span>
            ))}
            .
          </p>
        </section>

        <section className="card">
          <h2>Pessoas</h2>
          <ul className="people">
            {usage.people.map((p) => (
              <li key={p.id}>
                <Avatar name={p.name} image={p.image} />
                <span className="who">
                  {p.name}
                  <small>
                    {plural(p.books, "livro", "livros")}, {plural(p.days, "dia", "dias")} de uso no mês
                  </small>
                </span>
                <small>{formatSeen(p.last)}</small>
                {passwords.has(p.id) && (
                  <Sheet title={p.name} trigger={<Dots />} triggerLabel={`Opções de ${p.name}`} items={[{ label: "Criar link de senha nova", hint: "Para quem esqueceu a senha", panel: <ResetLink userId={p.id} name={p.name} /> }]} />
                )}
              </li>
            ))}
          </ul>
          <p className="hint">A data é a do último acesso. O mês são os últimos 30 dias. O app tem {plural(usage.families, "família", "famílias")}.</p>
        </section>
      </div>
    </Screen>
  );
}
