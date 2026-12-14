import type { InternalAxiosRequestConfig } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { aplicarSessao, definirSessaoApi } from "./apiSgp";

const configuracao = () => ({ headers: {} }) as InternalAxiosRequestConfig;

afterEach(() => {
  definirSessaoApi({});
  vi.restoreAllMocks();
});

describe("sessão nas chamadas da API", () => {
  it("envia o token da sessão e preserva a base já definida", () => {
    definirSessaoApi({ token: "token-da-sessao" });

    const resultado = aplicarSessao({
      ...configuracao(),
      baseURL: "https://gateway.exemplo/api/v1",
    });

    expect(resultado).toMatchObject({
      baseURL: "https://gateway.exemplo/api/v1",
      headers: { Authorization: "Bearer token-da-sessao", Accept: "application/json" },
    });
  });

  it("não envia Authorization sem sessão", () => {
    const resultado = aplicarSessao(configuracao());

    expect(resultado).toMatchObject({ headers: { Accept: "application/json" } });
    expect((resultado as InternalAxiosRequestConfig).headers.Authorization).toBeUndefined();
  });
});
