/** Foto da conta ou a inicial do nome. */
export function Avatar({ name, image, tone = "account" }: { name: string; image?: string | null; tone?: "account" | "saved" | "outside" }) {
  return (
    <i className={`avatar ${tone}`} aria-hidden>
      {image ? <img src={image} alt="" referrerPolicy="no-referrer" /> : name.slice(0, 1).toUpperCase()}
    </i>
  );
}
