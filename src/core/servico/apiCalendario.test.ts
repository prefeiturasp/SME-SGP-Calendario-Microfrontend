import type { InternalAxiosRequestConfig } from "axios";
import { afterEach, describe, expect, it } from "vitest";
import { configurarRequisicao } from "./apiCalendario";
import { definirSessaoApi } from "./apiSgp";

afterEach(() => {
  globalThis.__ENV__ = undefined;
});

describe("cliente HTTP da API do Calendário", () => {
  it("usa a URL configurada e envia o token da sessão do SGP", () => {
    globalThis.__ENV__ = { VITE_CALENDARIO_API: "https://gateway.exemplo/api/v1" };
    definirSessaoApi({ token: "token-da-sessao" });

    const configuracao = configurarRequisicao({ headers: {} } as InternalAxiosRequestConfig);

    expect(configuracao.baseURL).toBe("https://gateway.exemplo/api/v1");
    expect(configuracao.headers.Authorization).toBe("Bearer token-da-sessao");
  });

  it("não envia Authorization sem sessão", () => {
    definirSessaoApi({});

    const configuracao = configurarRequisicao({ headers: {} } as InternalAxiosRequestConfig);

    expect(configuracao.headers.Authorization).toBeUndefined();
  });
});
