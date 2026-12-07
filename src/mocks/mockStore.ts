import { configureStore } from "@reduxjs/toolkit";
import type { RootState } from "../types/redux";
import { TOKEN_COM_TODAS_AS_PERMISSOES } from "./tokenMock";

const estadoInicial: RootState = {
  usuario: {
    logado: true,
    token: TOKEN_COM_TODAS_AS_PERMISSOES,
    possuiPerfilSme: true,
    possuiPerfilSmeOuDre: true,
    possuiPerfilDre: false,
    rf: "0000001",
    permissoes: {
      "/calendario-escolar/tipo-feriado": {
        podeConsultar: true,
        podeIncluir: true,
        podeAlterar: true,
        podeExcluir: true,
      },
      "/calendario-escolar/periodos-escolares": {
        podeConsultar: true,
        podeIncluir: true,
        podeAlterar: true,
        podeExcluir: true,
      },
      "/calendario-escolar/periodo-fechamento-abertura": {
        podeConsultar: true,
        podeIncluir: true,
        podeAlterar: true,
        podeExcluir: true,
      },
      "/calendario-escolar/periodo-fechamento-reabertura": {
        podeConsultar: true,
        podeIncluir: true,
        podeAlterar: true,
        podeExcluir: true,
      },
      "/calendario-escolar/tipo-calendario-escolar": {
        podeConsultar: true,
        podeIncluir: true,
        podeAlterar: true,
        podeExcluir: true,
      },
      "/calendario-escolar/eventos": {
        podeConsultar: true,
        podeIncluir: true,
        podeAlterar: true,
        podeExcluir: true,
      },
    },
  },
  navegacao: { rotaAtiva: "/calendario-escolar/periodos-escolares" },
};

export const createMockStore = (estado: RootState = estadoInicial) =>
  configureStore({
    reducer: (state: RootState = estado) => state,
  });
