/** Quem já tem casa no app diz se ela é a mesma em que está entrando. */
export const SameHouse = ({ name, checked }: { name: string; checked?: boolean }) => (
  <label className="check">
    <input type="checkbox" name="merge" defaultChecked={checked} />
    <span>
      É a mesma casa que {name}
      <small>As duas viram uma só, com quem está nela. Não dá para desfazer.</small>
    </span>
  </label>
);
