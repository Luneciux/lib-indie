import { Mark } from "./mark";
import { Nav } from "./nav";

/** Aparece no toque, enquanto a tela de verdade não chega. */
export function LoadingScreen() {
  return (
    <>
      <main className="screen loading" aria-busy="true">
        <div className="head block">
          <header className="top">
            <span className="ghost" />
            <span className="mark">
              <Mark />
            </span>
            <span className="ghost" />
          </header>
          <div className="headline">
            <span className="ghost" />
          </div>
        </div>
        <p className="sr" role="status">
          Carregando
        </p>
        {[8, 13, 13].map((height, i) => (
          <span key={i} className="ghost" style={{ height: `${height}rem` }} />
        ))}
      </main>
      <Nav />
    </>
  );
}
