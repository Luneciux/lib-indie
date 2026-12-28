import { notFound } from "next/navigation";
import { PdfReader } from "@/components/pdf-reader";
import { getDb } from "@/db";
import { getBook } from "@/lib/library";
import { requireUser } from "@/lib/session";

export default async function Ler({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/ler/${id}`);
  const book = await getBook(getDb(), user.id, id);
  if (!book) notFound();
  return <PdfReader bookId={book.id} title={book.title} />;
}
