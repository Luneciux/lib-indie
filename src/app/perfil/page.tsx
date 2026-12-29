import { ProfilePage } from "@/components/profile-page";
import { requireUser } from "@/lib/session";

/** O meu perfil. */
export default async function MeuPerfil() {
  const user = await requireUser("/perfil");
  return <ProfilePage viewerId={user.id} id={user.id} />;
}
