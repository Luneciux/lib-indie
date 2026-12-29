import Link from "next/link";
import { getDb } from "@/db";
import { getChallengeInvites } from "@/lib/checkins";
import { getBookChanges } from "@/lib/house-edits";
import { getLoanNotices } from "@/lib/lending";
import { getNotices } from "@/lib/library";
import { currentUser } from "@/lib/session";

export async function Bell() {
  const user = await currentUser();
  if (!user) return null;
  const [invites, loans, changes, challenges] = await Promise.all([
    getNotices(getDb(), user.id), getLoanNotices(getDb(), user.id), getBookChanges(getDb(), user.id), getChallengeInvites(getDb(), user.id),
  ]);
  const count = invites.count + loans.count + changes.length + challenges.length;
  return (
    <Link href="/avisos" className="round bell" aria-label={count ? `Avisos, ${count} para responder` : "Avisos"}>
      <svg viewBox="0 0 24 24" aria-hidden>
        <path d="M6 10a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 15 6 10M10 20a2.2 2.2 0 0 0 4 0" />
      </svg>
      {count > 0 && <b>{count}</b>}
    </Link>
  );
}
