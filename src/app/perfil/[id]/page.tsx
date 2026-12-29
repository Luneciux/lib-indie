import { redirect } from "next/navigation";
import { ProfilePage } from "@/components/profile-page";
import { requireUser } from "@/lib/session";

/** O perfil de alguém da família ou de um amigo. */
export default async function Perfil({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/perfil/${id}`);
  if (id === user.id) redirect("/perfil");
  return <ProfilePage viewerId={user.id} id={id} />;
}
