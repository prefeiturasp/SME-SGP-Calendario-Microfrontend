import { afterEach, describe, expect, it, vi } from "vitest";
import { getCalendarioApiUrlOuProxy } from "./config";

afterEach(() => {
  globalThis.__ENV__ = undefined;
  vi.unstubAllEnvs();
});

describe("URL da API do Calendário para tipos de feriado", () => {
  it("sem configuração, usa o proxy do mesmo servidor que entrega o MFE, mesmo dentro do host", () => {
    vi.stubEnv("VITE_CALENDARIO_API", "");

    expect(getCalendarioApiUrlOuProxy("http://localhost:5175/assets/index-abc.js")).toBe(
      "http://localhost:5175/api-calendario"
    );
  });

  it("dá prioridade à configuração de execução (env.js) e tira a barra final", () => {
    vi.stubEnv("VITE_CALENDARIO_API", "https://build.exemplo/api/v1");
    globalThis.__ENV__ = { VITE_CALENDARIO_API: "https://execucao.exemplo/api/v1/" };

    expect(getCalendarioApiUrlOuProxy("http://localhost:5175/x.js")).toBe(
      "https://execucao.exemplo/api/v1"
    );
  });

  it("usa a configuração do build quando a de execução está vazia", () => {
    vi.stubEnv("VITE_CALENDARIO_API", "https://build.exemplo/api/v1");
    globalThis.__ENV__ = { VITE_CALENDARIO_API: "" };

    expect(getCalendarioApiUrlOuProxy("http://localhost:5175/x.js")).toBe(
      "https://build.exemplo/api/v1"
    );
  });

  it("dá prioridade à URL informada pelo host", async () => {
    vi.resetModules();
    const config = await import("./config");
    globalThis.__ENV__ = { VITE_CALENDARIO_API: "https://execucao.exemplo/api/v1" };

    config.definirUrlApiCalendario("https://host.exemplo/api/v1/");

    expect(config.getCalendarioApiUrlOuProxy("http://localhost:5175/x.js")).toBe(
      "https://host.exemplo/api/v1"
    );
  });
});
