import { redirect } from "next/navigation";

/** O endereço antigo, de quando as badges eram separadas por ano. */
export default function BadgesDoAno() {
  redirect("/perfil/badges");
}
