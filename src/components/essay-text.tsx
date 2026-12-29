/** O texto da resenha, com um parágrafo a cada linha em branco. */
export const EssayText = ({ body }: { body: string }) => (
  <div className="essay-text">
    {body.split(/\n\s*\n/).map((p, i) => (
      <p key={i}>{p.trim()}</p>
    ))}
  </div>
);
