import { afterEach, describe, expect, it, vi } from "vitest";
import { getCalendarioApiUrl } from "./config";

afterEach(() => {
  globalThis.__ENV__ = undefined;
  vi.unstubAllEnvs();
});

describe("URL da API do Calendário", () => {
  it("sem API nova configurada, usa a base do SGP com /v1", () => {
    vi.stubEnv("VITE_CALENDARIO_API", "");
    vi.stubEnv("VITE_SGP_API", "https://sgp.exemplo/api");

    expect(getCalendarioApiUrl()).toBe("https://sgp.exemplo/api/v1");
  });

  it("dá prioridade à configuração de execução (env.js) e tira a barra final", () => {
    vi.stubEnv("VITE_CALENDARIO_API", "https://build.exemplo/api/v1");
    globalThis.__ENV__ = { VITE_CALENDARIO_API: "https://execucao.exemplo/api/v1/" };

    expect(getCalendarioApiUrl()).toBe("https://execucao.exemplo/api/v1");
  });

  it("usa a configuração do build quando a de execução está vazia", () => {
    vi.stubEnv("VITE_CALENDARIO_API", "https://build.exemplo/api/v1");
    globalThis.__ENV__ = { VITE_CALENDARIO_API: "" };

    expect(getCalendarioApiUrl()).toBe("https://build.exemplo/api/v1");
  });

  it("dá prioridade à URL informada pelo host", async () => {
    vi.resetModules();
    const config = await import("./config");
    globalThis.__ENV__ = { VITE_CALENDARIO_API: "https://execucao.exemplo/api/v1" };

    config.definirUrlApiCalendario("https://host.exemplo/api/v1/");

    expect(config.getCalendarioApiUrl()).toBe("https://host.exemplo/api/v1");
  });
});
