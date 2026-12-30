const SHOWN = 5;

/** Um pedaço da trilha de capítulos, em volta de onde a pessoa está. É só desenho: o texto ao lado diz o progresso. */
export function MiniTrail({ chapters, done }: { chapters: number; done: number }) {
  const first = Math.max(0, Math.min(done - 2, chapters - SHOWN));
  return (
    <span className="mini-trail" aria-hidden>
      {Array.from({ length: Math.min(SHOWN, chapters) }, (_, i) => first + i).map((i) => (
        <i key={i} className={i < done ? "done" : i === done ? "next" : undefined}>
          {i < done ? (
            <svg viewBox="0 0 24 24">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          ) : (
            i + 1
          )}
        </i>
      ))}
    </span>
  );
}
