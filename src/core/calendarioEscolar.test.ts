import { describe, expect, it } from "vitest";
import {
  chaveDoDia,
  codigoDoFiltro,
  comOpcaoTodas,
  converterModalidade,
  formatarDataBr,
  formatarNumeroDia,
  mapearAbrangencias,
  mesmoDia,
  montarGradeDoMes,
  periodoDoEvento,
} from "./calendarioEscolar";
import { Modalidade, ModalidadeTipoCalendario, OPCAO_TODOS } from "./constantes";

describe("regras do calendário escolar", () => {
  it("converte a modalidade do tipo de calendário para a abrangência", () => {
    expect(converterModalidade(ModalidadeTipoCalendario.EJA)).toBe(Modalidade.EJA);
    expect(converterModalidade(ModalidadeTipoCalendario.CELP)).toBe(Modalidade.CELP);
    expect(converterModalidade(ModalidadeTipoCalendario.INFANTIL)).toBe(Modalidade.INFANTIL);
    expect(converterModalidade(ModalidadeTipoCalendario.FUNDAMENTAL_MEDIO)).toBe(
      Modalidade.FUNDAMENTAL,
    );
    expect(converterModalidade(undefined)).toBeNull();
    expect(converterModalidade("3")).toBe(Modalidade.INFANTIL);
    expect(converterModalidade("3f1b2c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d")).toBeNull();
  });

  it("omite o código Todas nas consultas de evento", () => {
    expect(codigoDoFiltro("108100")).toBe("108100");
    expect(codigoDoFiltro(OPCAO_TODOS)).toBeUndefined();
    expect(codigoDoFiltro(undefined)).toBeUndefined();
  });

  it("monta a grade 6x7 começando no domingo da semana do dia 1", () => {
    const grade = montarGradeDoMes(2026, 1);
    expect(grade).toHaveLength(6);
    expect(grade[0]).toHaveLength(7);
    expect(grade[0][0].getDay()).toBe(0);
    expect(chaveDoDia(grade[0][0])).toBe("2025-12-28");
    expect(formatarNumeroDia(grade[0][4])).toBe("01");
  });

  it("mapeia e ordena as abrangências e inclui a opção Todas", () => {
    const lista = mapearAbrangencias([
      { codigo: "2", nome: "DRE Z" },
      { codigo: "1", nome: "DRE A", abreviacao: "A" },
      { nome: "sem codigo" },
    ]);
    expect(lista.map((item) => item.desc)).toEqual(["DRE A", "DRE Z"]);
    expect(comOpcaoTodas(lista)[0]).toEqual({ valor: OPCAO_TODOS, desc: "Todas" });
  });

  it("compara dias, formata datas e só mostra período quando início e fim diferem", () => {
    const dia = new Date(2026, 0, 2);
    expect(mesmoDia(dia, new Date(2026, 0, 2))).toBe(true);
    expect(mesmoDia(dia, new Date(2026, 0, 3))).toBe(false);
    expect(formatarDataBr("2026-01-02")).toBe("02/01/2026");
    expect(formatarDataBr("invalida")).toBe("invalida");
    expect(
      periodoDoEvento({ dataInicio: "2026-01-02", dataFim: "2026-01-05" }),
    ).toEqual({ inicio: "2026-01-02", fim: "2026-01-05" });
    expect(
      periodoDoEvento({ dataInicio: "2026-01-02", dataFim: "2026-01-02" }),
    ).toBeNull();
    expect(periodoDoEvento({ dataInicio: "2026-01-02" })).toBeNull();
  });
});
