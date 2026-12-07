import { describe, expect, it } from "vitest";
import { ROTAS } from "../constantes";
import { CODIGOS_POR_TELA, permissoesDaTela } from "./permissoes";

const nenhuma = { podeConsultar: false, podeIncluir: false, podeAlterar: false, podeExcluir: false };

describe("permissões por tela", () => {
  it("usa os códigos do SGP para o tipo de feriado", () => {
    expect(CODIGOS_POR_TELA[ROTAS.TIPO_FERIADO]).toEqual({
      consultar: "80",
      incluir: "81",
      excluir: "82",
      alterar: "83",
    });
  });

  it("libera cada ação pelo seu código", () => {
    expect(permissoesDaTela(["80"], ROTAS.TIPO_FERIADO)).toEqual({ ...nenhuma, podeConsultar: true });
    expect(permissoesDaTela(["81"], ROTAS.TIPO_FERIADO)).toEqual({ ...nenhuma, podeIncluir: true });
    expect(permissoesDaTela(["82"], ROTAS.TIPO_FERIADO)).toEqual({ ...nenhuma, podeExcluir: true });
    expect(permissoesDaTela(["83"], ROTAS.TIPO_FERIADO)).toEqual({ ...nenhuma, podeAlterar: true });
  });

  it("não libera nada sem códigos ou com códigos de outra tela", () => {
    expect(permissoesDaTela([], ROTAS.TIPO_FERIADO)).toEqual(nenhuma);
    expect(permissoesDaTela(["64", "65", "88"], ROTAS.TIPO_FERIADO)).toEqual(nenhuma);
  });

  it("cobre todas as telas do calendário com o primeiro código de cada uma", () => {
    expect(
      Object.fromEntries(
        Object.entries(CODIGOS_POR_TELA).map(([tela, codigos]) => [tela, codigos.consultar])
      )
    ).toEqual({
      [ROTAS.TIPO_CALENDARIO_ESCOLAR]: "64",
      [ROTAS.PERIODOS_ESCOLARES]: "68",
      [ROTAS.PERIODO_FECHAMENTO_ABERTURA]: "72",
      [ROTAS.PERIODO_FECHAMENTO_REABERTURA]: "76",
      [ROTAS.TIPO_FERIADO]: "80",
      [ROTAS.TIPO_EVENTOS]: "84",
      [ROTAS.EVENTOS]: "88",
    });
  });
});
