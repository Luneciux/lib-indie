import { afterEach, expect, test, vi } from "vitest";
import { googleEnabled } from "@/lib/auth";

afterEach(() => vi.unstubAllEnvs());

test("o botão do Google só aparece com as duas credenciais de verdade", () => {
  const check = (id: string, secret: string) => {
    vi.stubEnv("GOOGLE_CLIENT_ID", id);
    vi.stubEnv("GOOGLE_CLIENT_SECRET", secret);
    return googleEnabled();
  };
  const id = "123-abc.apps.googleusercontent.com";
  expect(check("COLE_AQUI", "COLE_AQUI")).toBe(false);
  expect(check(id, "COLE_AQUI")).toBe(false);
  expect(check("COLE_AQUI", "segredo")).toBe(false);
  expect(check("", "")).toBe(false);
  expect(check(`${id}\n`, "segredo")).toBe(true);
});
