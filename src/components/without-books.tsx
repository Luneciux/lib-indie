/** Escolha de entrar na família antes de mostrar os livros. */
export const WithoutBooks = () => (
  <label className="check">
    <input type="checkbox" name="withoutBooks" />
    <span>
      Entrar sem mostrar os meus livros
      <small>Você vê os da família e põe os seus depois, em Família</small>
    </span>
  </label>
);
