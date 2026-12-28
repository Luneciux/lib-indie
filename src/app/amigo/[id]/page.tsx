import { redirect } from "next/navigation";

/** Endereço antigo da estante de um amigo. */
export default async function Amigo({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/amigos/${encodeURIComponent((await params).id)}`);
}
