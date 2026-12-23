import { describe, expect, it } from "vitest";
import { ModalidadeTipoCalendario, OPCAO_TODOS } from "../constantes";
import type {
  CadastroReabertura,
  ReaberturaDetalhe,
} from "../fechamentoReabertura";
import {
  bimestresMarcados,
  bimestresParaSalvar,
  encontrarReaberturaSobreposta,
  mensagemReaberturaSobreposta,
  mesclarAbrangencias,
  montarListaBimestres,
  onchangeMultiSelect,
  quantidadeBimestres,
  ordenarPorNome,
} from "./reabertura";

describe("regras da reabertura", () => {
  it("trata a opção todos no multisseleção", () => {
    const definir = (valores: string[]) => {
      recebidos = valores;
    };
    let recebidos: string[] = [];

    onchangeMultiSelect(["1", OPCAO_TODOS], ["1"], definir);
    expect(recebidos).toEqual([OPCAO_TODOS]);

    onchangeMultiSelect([OPCAO_TODOS, "2"], [OPCAO_TODOS], definir);
    expect(recebidos).toEqual(["2"]);
  });

  it("monta bimestres anuais e semestrais e expande todos ao salvar", () => {
    expect(montarListaBimestres(4).map((item) => item.valor)).toEqual([
      "1",
      "2",
      "3",
      "4",
      OPCAO_TODOS,
    ]);
    expect(montarListaBimestres(2).map((item) => item.descricao)).toEqual([
      "Primeiro Bimestre",
      "Segundo Bimestre",
      "Todos",
    ]);
    expect(
      bimestresParaSalvar([OPCAO_TODOS], montarListaBimestres(2)),
    ).toEqual([1, 2]);
    expect(bimestresParaSalvar(["1", "3"], montarListaBimestres(4))).toEqual([1, 3]);
  });

  it.each([
    ["da EJA de 2022 tem 2", ModalidadeTipoCalendario.EJA, 2022, 2],
    ["do CELP de 2026 tem 2", ModalidadeTipoCalendario.CELP, 2026, 2],
    ["da EJA de 2021 tem 4", ModalidadeTipoCalendario.EJA, 2021, 4],
    ["do CELP de 2019 tem 4", ModalidadeTipoCalendario.CELP, 2019, 4],
    ["do fundamental tem 4", ModalidadeTipoCalendario.FUNDAMENTAL_MEDIO, 2026, 4],
    ["do infantil tem 4", ModalidadeTipoCalendario.INFANTIL, 2026, 4],
  ])("calendário %s bimestres", (_, modalidadeLegada, anoLetivo, quantidade) => {
    expect(quantidadeBimestres({ modalidadeLegada, anoLetivo })).toBe(quantidade);
  });

  it("considera quatro bimestres sem calendário", () => {
    expect(quantidadeBimestres(null)).toBe(4);
  });

  it("converte o array booleano da consulta nos bimestres marcados", () => {
    expect(bimestresMarcados([true, false, true, false])).toEqual([1, 3]);
  });

  it("mescla abrangências sem repetir código e ordena pelo nome", () => {
    const lista = mesclarAbrangencias(
      [{ codigo: "1", nome: "Zona Norte" }],
      [
        { codigo: "1", nome: "Zona Norte" },
        { codigo: "2", nome: "Butantã" },
      ],
    );
    expect(lista.map((item) => item.codigo)).toEqual(["1", "2"]);
    expect([...lista].sort(ordenarPorNome("nome")).map((item) => item.nome)).toEqual([
      "Butantã",
      "Zona Norte",
    ]);
  });

  it("mantém as abrangências atuais quando a histórica traz outras", () => {
    const lista = mesclarAbrangencias(
      [
        { codigo: "1", nome: "Zona Norte" },
        { codigo: "2", nome: "Butantã" },
      ],
      [{ codigo: "3", nome: "Ipiranga" }],
    );
    expect(lista.map((item) => item.codigo)).toEqual(["1", "2", "3"]);
  });
});

describe("sobreposição de reaberturas", () => {
  const cadastrada = (
    dados: Partial<ReaberturaDetalhe> = {},
  ): ReaberturaDetalhe => ({
    id: 1,
    tipoCalendarioId: 1,
    dataInicio: "2026-07-04",
    dataFim: "2026-09-14",
    descricao: "Prorrogação de prazo do 1° semestre",
    bimestres: [true, true, false, false],
    ...dados,
  });

  const nova = (
    dados: Partial<CadastroReabertura> = {},
  ): CadastroReabertura => ({
    tipoCalendarioId: 1,
    dreCodigo: "",
    ueCodigo: "",
    descricao: "Nova reabertura",
    inicio: new Date(2026, 8, 1),
    fim: new Date(2026, 8, 30),
    bimestres: [1],
    ...dados,
  });

  it("acusa conflito entre reaberturas da rede com a mensagem do legado", () => {
    const existente = encontrarReaberturaSobreposta(nova(), [cadastrada()]);

    expect(existente?.id).toBe(1);
    expect(mensagemReaberturaSobreposta(cadastrada())).toBe(
      "Não é possível persistir pois já existe uma reabertura cadastrada que começa em 04/07/2026 e termina em 14/09/2026",
    );
  });

  it("compara DRE somente com reaberturas da mesma DRE", () => {
    const daDre = cadastrada({ dreCodigo: "108100" });

    expect(encontrarReaberturaSobreposta(nova({ dreCodigo: "108100" }), [daDre])).toBeDefined();
    expect(encontrarReaberturaSobreposta(nova({ dreCodigo: "108200" }), [daDre])).toBeUndefined();
    expect(encontrarReaberturaSobreposta(nova({ dreCodigo: "108100" }), [cadastrada()])).toBeUndefined();
  });

  it("compara UE somente com reaberturas da mesma UE", () => {
    const daUe = cadastrada({ dreCodigo: "108100", ueCodigo: "094765" });
    const mesmaUe = nova({ dreCodigo: "108100", ueCodigo: "094765" });
    const outraUe = nova({ dreCodigo: "108100", ueCodigo: "019455" });

    expect(encontrarReaberturaSobreposta(mesmaUe, [daUe])).toBeDefined();
    expect(encontrarReaberturaSobreposta(outraUe, [daUe])).toBeUndefined();
    expect(
      encontrarReaberturaSobreposta(mesmaUe, [cadastrada({ dreCodigo: "108100" })]),
    ).toBeUndefined();
  });

  it("conta o dia de borda e libera períodos que não se cruzam", () => {
    const comecaNoFim = nova({ inicio: new Date(2026, 8, 14) });
    const comecaDepois = nova({ inicio: new Date(2026, 8, 15) });

    expect(encontrarReaberturaSobreposta(comecaNoFim, [cadastrada()])).toBeDefined();
    expect(encontrarReaberturaSobreposta(comecaDepois, [cadastrada()])).toBeUndefined();
  });

  it("acusa conflito quando a nova começa antes e termina no meio da existente", () => {
    const cobreOInicio = nova({
      inicio: new Date(2026, 5, 20),
      fim: new Date(2026, 6, 10),
    });

    expect(encontrarReaberturaSobreposta(cobreOInicio, [cadastrada()])).toBeDefined();
  });

  it("ignora o próprio registro na alteração e outros calendários", () => {
    expect(encontrarReaberturaSobreposta(nova({ id: 1 }), [cadastrada()])).toBeUndefined();
    expect(encontrarReaberturaSobreposta(nova({ id: "1" }), [cadastrada()])).toBeUndefined();
    expect(
      encontrarReaberturaSobreposta(nova({ tipoCalendarioId: 2 }), [cadastrada()]),
    ).toBeUndefined();
  });
});
