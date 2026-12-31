import Link from "next/link";
import { formatDate } from "@/lib/dates";
import { excerpt } from "@/lib/essays";
import type { getProfileEssays } from "@/lib/profile";
import { Cover } from "./cover";

/** Resenhas de uma pessoa, com a capa e o começo do texto. */
export const EssayList = ({ essays }: { essays: Awaited<ReturnType<typeof getProfileEssays>> }) => (
  <ul className="my-essays">
    {essays.map((e) => (
      <li key={e.bookId}>
        <Link href={e.href} className="card">
          <Cover title={e.book.title} author={e.book.author} url={e.book.coverUrl} />
          <span>
            <b>{e.title}</b>
            <small>
              {e.book.title}, {formatDate(e.createdAt)}
            </small>
            <span>{excerpt(e.body, 140)}</span>
          </span>
        </Link>
      </li>
    ))}
  </ul>
);
