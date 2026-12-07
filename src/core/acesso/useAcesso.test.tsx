import { configureStore, createAction, createReducer } from "@reduxjs/toolkit";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { Provider } from "react-redux";
import { describe, expect, it } from "vitest";
import { tokenComPermissoes } from "../../test/token";
import type { UsuarioState } from "../../types/redux";
import { ROTAS } from "../constantes";
import { useAcesso } from "./useAcesso";

const todas = { podeConsultar: true, podeIncluir: true, podeAlterar: true, podeExcluir: true };
const nenhuma = { podeConsultar: false, podeIncluir: false, podeAlterar: false, podeExcluir: false };
const trocarToken = createAction<string | undefined>("usuario/trocarToken");

const renderizarAcesso = (usuario: UsuarioState) => {
  const store = configureStore({
    reducer: {
      usuario: createReducer(usuario, (builder) =>
        builder.addCase(trocarToken, (estado, { payload }) => ({ ...estado, token: payload }))
      ),
    },
  });
  const comStore = ({ children }: { children: ReactNode }) => (
    <Provider store={store}>{children}</Provider>
  );
  const hook = renderHook(() => useAcesso(ROTAS.TIPO_FERIADO), { wrapper: comStore });
  return { ...hook, trocarToken: (token?: string) => act(() => store.dispatch(trocarToken(token))) };
};

describe("acesso pelo token da sessão", () => {
  it("acompanha a troca do token, como na troca de perfil", () => {
    const { result, trocarToken } = renderizarAcesso({
      token: tokenComPermissoes(ROTAS.TIPO_FERIADO, { podeConsultar: true }),
    });
    expect(result.current).toEqual({ ...nenhuma, podeConsultar: true });

    trocarToken(tokenComPermissoes(ROTAS.TIPO_FERIADO, todas));
    expect(result.current).toEqual(todas);

    trocarToken(undefined);
    expect(result.current).toEqual(nenhuma);
  });

  it("não usa as permissões do menu do host", () => {
    const { result } = renderizarAcesso({
      token: tokenComPermissoes(ROTAS.TIPO_FERIADO, {}),
      permissoes: { [ROTAS.TIPO_FERIADO]: todas },
    });
    expect(result.current).toEqual(nenhuma);
  });
});
