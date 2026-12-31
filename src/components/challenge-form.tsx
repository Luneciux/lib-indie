import { createChallenge, updateChallenge } from "@/app/actions";
import { addDays, today } from "@/lib/dates";
import { DEFAULT_RULES, RULES, type Rules } from "@/lib/rules";
import { ActionForm } from "./action-form";

type Props = {
  /** Quem cria usa a leitura bíblica. */
  bible: boolean;
  /** Quem ainda dá para chamar. */
  people: { id: string; name: string }[];
  current?: { id: string; name: string; rules: Rules; startsOn: string; endsOn: string };
};

/** Cria uma disputa ou muda a que já existe. */
export function ChallengeForm({ people, current, bible }: Props) {
  const start: Rules = current?.rules ?? (bible ? { ...DEFAULT_RULES, biblia: 5 } : DEFAULT_RULES);
  // Em disputa antiga a Bíblia conta como os outros capítulos, e salvar não muda isso.
  const rules: Rules = { ...start, biblia: start.biblia ?? (current ? start.capitulo : undefined) };
  return (
    <ActionForm
      action={current ? updateChallenge : createChallenge}
      submit={current ? "Salvar" : "Criar disputa"}
      pendingLabel={current ? undefined : "Criando…"}
      hidden={current && { challengeId: current.id }}
    >
      <label>
        Nome
        <input name="name" defaultValue={current?.name} placeholder="Férias de leitura" required maxLength={60} autoComplete="off" />
      </label>
      <fieldset className="invitees rule-list">
        <legend>O que vale ponto, e quanto</legend>
        <p className="hint">Pode ser menos de 1, como 0,25 por página.</p>
        {RULES.filter((r) => r.id !== "biblia" || bible || rules.biblia).map((r) => {
          const points = rules[r.id] || undefined;
          return (
            <div key={r.id}>
              <label className="check">
                <input type="checkbox" name="rule" value={r.id} defaultChecked={points !== undefined} />
                <span>
                  {r.label}
                  {r.about && <small>{r.about}</small>}
                </span>
              </label>
              <input name={`points-${r.id}`} inputMode="decimal" required pattern="(?=.*[1-9])(1000|\d{1,3}([.,]\d{1,2})?)" title="De 0,01 a 1000, com até duas casas depois da vírgula" maxLength={7} autoComplete="off" defaultValue={String(points ?? r.points).replace(".", ",")} aria-label={`Pontos: ${r.label}`} />
            </div>
          );
        })}
      </fieldset>
      <div className="answers">
        <label>
          Começa
          <input name="startsOn" type="date" defaultValue={current?.startsOn ?? today()} required />
        </label>
        <label>
          Termina
          <input name="endsOn" type="date" defaultValue={current?.endsOn ?? addDays(today(), 29)} required />
        </label>
      </div>
      {people.length > 0 ? (
        <fieldset className="invitees">
          <legend>{current ? "Chamar mais gente" : "Quem participa"}</legend>
          {people.map((p) => (
            <label key={p.id} className="check">
              <input type="checkbox" name="people" value={p.id} />
              {p.name}
            </label>
          ))}
        </fieldset>
      ) : (
        <p className="hint">{current ? "Todos da sua família e os seus amigos já foram chamados." : "Quando você tiver família ou amigos no app, dá para chamar eles aqui."}</p>
      )}
    </ActionForm>
  );
}
