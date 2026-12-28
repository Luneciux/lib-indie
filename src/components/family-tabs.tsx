import Link from "next/link";

type Props = { families: { id: string; name: string }[]; current?: string };

/** Troca entre as famílias da pessoa. Com mais de uma, dá para ver todas juntas. */
export function FamilyTabs({ families, current }: Props) {
  if (families.length < 2) return null;
  const tabs = [...families.map((f) => ({ ...f, href: `/familia?f=${f.id}` })), { id: "todas", name: "Todas juntas", href: "/familia/todas" }];
  return (
    <nav className="chips families" aria-label="Suas famílias">
      {tabs.map((t) => (
        <Link key={t.id} href={t.href} aria-current={t.id === current ? "page" : undefined}>
          {t.name}
        </Link>
      ))}
    </nav>
  );
}
