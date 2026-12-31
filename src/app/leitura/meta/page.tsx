import { redirect } from "next/navigation";

/** As metas agora ficam em Planos, junto com o resto. O endereço antigo continua valendo. */
export default function Metas() {
  redirect("/planos#livros");
}
