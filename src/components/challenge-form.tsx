import { createChallenge, updateChallenge } from "@/app/actions";
import { METRICS } from "@/lib/checkins";
import { addDays, today } from "@/lib/dates";
import { ActionForm } from "./action-form";

type Props = {
  /** Quem ainda dá para chamar. */
  people: { id: string; name: string }[];
  current?: { id: string; name: string; metric: string; startsOn: string; endsOn: string };
};

/** Cria um desafio ou muda o que já existe. */
export function ChallengeForm({ people, current }: Props) {
  return (
    <ActionForm
      action={current ? updateChallenge : createChallenge}
      submit={current ? "Salvar" : "Criar desafio"}
      pendingLabel={current ? undefined : "Criando…"}
      hidden={current && { challengeId: current.id }}
    >
      <label>
        Nome
        <input name="name" defaultValue={current?.name} placeholder="Férias de leitura" required maxLength={60} autoComplete="off" />
      </label>
      <label>
        O que vale ponto
        <select name="metric" defaultValue={current?.metric ?? "pontos"}>
          {METRICS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}: {m.about.toLowerCase()}
            </option>
          ))}
        </select>
      </label>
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
