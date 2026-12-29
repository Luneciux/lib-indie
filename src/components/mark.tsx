/** A logo: um livro saindo do lugar na prateleira, e o nome do app. */
export function Mark() {
  return (
    <>
      <svg viewBox="0 0 76 70" aria-hidden>
        <rect y="18" width="16" height="52" rx="4" />
        <rect x="20" y="18" width="16" height="52" rx="4" />
        <rect className="out" x="40" width="16" height="52" rx="4" />
        <rect x="60" y="18" width="16" height="52" rx="4" />
      </svg>
      estante
    </>
  );
}
