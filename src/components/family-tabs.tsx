import Link from "next/link";

type Props = { families: { id: string; name: string }[]; current?: string };

/** Troca entre as famílias da pessoa. Com mais de uma, dá para ver todas juntas. No fim, as que só olho. */
export function FamilyTabs({ families, current }: Props) {
  if (!families.length) return null;
  const tabs = [
    ...families.map((f) => ({ ...f, href: `/familia?f=${f.id}` })),
    ...(families.length > 1 ? [{ id: "todas", name: "Todas juntas", href: "/familia/todas" }] : []),
    { id: "amigas", name: "Famílias amigas", href: "/amigos" },
  ];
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
