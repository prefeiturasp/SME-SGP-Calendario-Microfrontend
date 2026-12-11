import dayjs from "dayjs";
import { describe, expect, it } from "vitest";
import { OPCAO_TODOS } from "../../core/constantes";
import type { PayloadEvento } from "../../types/eventos";
import {
  bimestresAte,
  deDetalhe,
  deFeriado,
  deListagem,
  deTipoEventoCadastro,
  paraCorpo,
  paraQueryListagem,
  paraRecorrencia,
  type DetalheEventoApi,
} from "./eventoAdaptador";

const CALENDARIO = "00000000-0000-4000-8000-000000000011";
const OUTRO_CALENDARIO = "00000000-0000-4000-8000-000000000012";
const EVENTO = "00000000-0000-4000-8000-000000000005";
const FERIADO = "00000000-0000-4000-8000-000000000021";

describe("paraQueryListagem", () => {
  it("converte o filtro da tela na consulta da API", () => {
    expect(
      paraQueryListagem(2, 10, {
        tipoCalendarioId: CALENDARIO,
        dreId: "100000",
        ueId: "900001",
        tipoEventoId: "8",
        nomeEvento: "  reunião ",
        dataInicio: "03-01-2026",
        dataFim: "03-31-2026",
        ehEventosTodaRede: false,
      }),
    ).toEqual({
      pagina_atual: 2,
      tamanho_pagina: 10,
      tipo_calendario_uuid: CALENDARIO,
      dre_id: "100000",
      ue_id: "900001",
      tipo_evento_id: "8",
      nome_evento: "reunião",
      data_inicio: "2026-03-01",
      data_fim: "2026-03-31",
      eh_eventos_toda_rede: undefined,
    });
  });

  it("Todas e vazio não filtram", () => {
    const consulta = paraQueryListagem(1, 10, {
      tipoCalendarioId: CALENDARIO,
      dreId: OPCAO_TODOS,
      ueId: "",
      ehTodasDres: true,
      ehTodasUes: true,
      ehEventosTodaRede: true,
    });

    expect(consulta.dre_id).toBeUndefined();
    expect(consulta.ue_id).toBeUndefined();
    expect(consulta.nome_evento).toBeUndefined();
    expect(consulta.data_inicio).toBeUndefined();
    expect(consulta.eh_eventos_toda_rede).toBe(true);
  });
});

describe("deListagem", () => {
  it("usa os códigos UUID como id e mantém o total", () => {
    const pagina = deListagem({
      itens: [
        {
          codigo_uuid: EVENTO,
          tipo_calendario_uuid: CALENDARIO,
          nome: "Evento fictício",
          tipo_evento: { id: 8, descricao: "Tipo fictício" },
          dre_id: null,
          ue_id: null,
          descricao_dre_ue: null,
          status: 1,
          criado_por: "FULANO DE TAL",
          criado_rf: "0000001",
          criado_em: "2026-03-01T09:00:00.123456-03:00",
          data_inicio: "2026-03-10",
          data_fim: null,
        },
      ],
      total_itens: 31,
      pagina_atual: 1,
      tamanho_pagina: 10,
    });

    expect(pagina.totalRegistros).toBe(31);
    expect(pagina.items[0]).toMatchObject({
      id: EVENTO,
      tipoCalendarioId: CALENDARIO,
      dreId: null,
      descricaoDreUe: undefined,
      criadoEm: "2026-03-01T09:00:00",
      dataInicio: "2026-03-10T00:00:00",
      dataFim: null,
    });
  });
});

describe("deDetalhe", () => {
  const detalhe: DetalheEventoApi = {
    codigo_uuid: EVENTO,
    nome: "Evento fictício",
    descricao: null,
    tipo_calendario_uuid: CALENDARIO,
    tipo_evento_id: 8,
    dre_id: "100000",
    ue_id: null,
    data_inicio: "2026-03-10",
    data_fim: "2026-03-12",
    letivo: 1,
    feriado_uuid: FERIADO,
    bimestre: null,
    status: 1,
    pode_alterar: false,
    pode_alterar_excluir_por_perfil_abrangencia: true,
    recorrencia_eventos: null,
    criado_em: "2026-03-01T09:00:00Z",
    criado_por: "FULANO DE TAL",
    criado_rf: "0000001",
    alterado_em: null,
    alterado_por: null,
    alterado_rf: null,
  };

  it("leva os códigos UUID e as permissões ao formulário", () => {
    expect(deDetalhe(detalhe)).toMatchObject({
      id: EVENTO,
      tipoCalendarioId: CALENDARIO,
      feriadoId: FERIADO,
      descricao: "",
      bimestre: [],
      dataFim: "2026-03-12T00:00:00",
      podeAlterar: false,
      podeAlterarExcluirPorPerfilAbrangencia: true,
      alteradoEm: undefined,
    });
  });
});

describe("paraCorpo", () => {
  const payload: PayloadEvento = {
    tipoCalendarioId: CALENDARIO,
    dreId: OPCAO_TODOS,
    ueId: "",
    nome: "Evento fictício",
    tipoEventoId: "8",
    feriadoId: FERIADO,
    bimestre: ["1", "2"],
    dataInicio: new Date(2026, 2, 10),
    dataFim: null,
    letivo: 1,
    descricao: "",
    recorrenciaEventos: null,
    tiposCalendarioParaCopiar: [
      { tipoCalendarioId: OUTRO_CALENDARIO, nomeCalendario: "Calendário fictício" },
    ],
  };

  it("monta o corpo do cadastro", () => {
    expect(paraCorpo(payload)).toEqual({
      tipo_calendario_uuid: CALENDARIO,
      tipo_evento_id: 8,
      nome: "Evento fictício",
      descricao: null,
      data_inicio: "2026-03-10",
      data_fim: null,
      letivo: 1,
      feriado_uuid: FERIADO,
      dre_id: null,
      ue_id: null,
      bimestre: [1, 2],
      data_confirmada: false,
      alterar_a_recorrencia_completa: false,
      recorrencia_eventos: null,
      tipos_calendario_para_copiar: [
        { tipo_calendario_uuid: OUTRO_CALENDARIO, nome_calendario: "Calendário fictício" },
      ],
    });
  });

  it("leva a confirmação da data e a série", () => {
    const corpo = paraCorpo({
      ...payload,
      dreId: "100000",
      ueId: "900001",
      DataConfirmada: true,
      AlterarARecorrenciaCompleta: true,
    });

    expect(corpo).toMatchObject({
      dre_id: "100000",
      ue_id: "900001",
      data_confirmada: true,
      alterar_a_recorrencia_completa: true,
    });
  });
});

describe("paraRecorrencia", () => {
  it("converte a repetição semanal", () => {
    expect(
      paraRecorrencia({
        dataInicio: dayjs("2026-03-10"),
        dataFim: null,
        diaDeOcorrencia: null,
        diasDaSemana: ["1", "3"],
        padrao: "1",
        padraoRecorrenciaMensal: null,
        repeteACada: 2,
      }),
    ).toEqual({
      data_inicio: "2026-03-10",
      data_fim: null,
      padrao: 1,
      padrao_recorrencia_mensal: null,
      dia_de_ocorrencia: null,
      dias_da_semana: [1, 3],
      repete_a_cada: 2,
    });
  });

  it("converte a repetição mensal no dia", () => {
    expect(
      paraRecorrencia({
        dataInicio: dayjs("2026-03-10"),
        dataFim: dayjs("2026-06-10"),
        diaDeOcorrencia: 10,
        diasDaSemana: [],
        padrao: "2",
        padraoRecorrenciaMensal: "0",
        repeteACada: 1,
      }),
    ).toMatchObject({
      data_fim: "2026-06-10",
      padrao: 2,
      padrao_recorrencia_mensal: 0,
      dia_de_ocorrencia: 10,
    });
  });

  it("sem repetição devolve nulo", () => {
    expect(paraRecorrencia(null)).toBeNull();
  });
});

describe("demais conversões", () => {
  it("tipo de evento, feriado e bimestres", () => {
    expect(
      deTipoEventoCadastro({
        id: 8,
        descricao: "Tipo",
        local_ocorrencia: 3,
        tipo_data: 2,
        letivo: 1,
        ativo: true,
      }),
    ).toEqual({ id: 8, descricao: "Tipo", localOcorrencia: 3, tipoData: 2, letivo: 1 });
    expect(deFeriado({ codigo_uuid: FERIADO, nome: "Feriado fictício" })).toEqual({
      id: FERIADO,
      nome: "Feriado fictício",
    });
    expect(bimestresAte(2)).toEqual([
      { valor: 1, desc: "1º Bimestre" },
      { valor: 2, desc: "2º Bimestre" },
    ]);
  });
});
