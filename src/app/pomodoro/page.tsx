import { Pomodoro } from "@/components/pomodoro";

export const metadata = { title: "Pomodoro" };

/** Só o cronômetro: sem livro, meta nem check-in. */
export default function Page() {
  return <Pomodoro />;
}
