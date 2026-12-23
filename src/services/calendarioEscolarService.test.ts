import { afterEach, describe, expect, it, vi } from "vitest";
import { getCalendarioApiUrl } from "../config";
import * as apiSgp from "../core/servico/apiSgp";
import { calendarioEscolarService } from "./calendarioEscolarService";

const api = () => ({ baseURL: getCalendarioApiUrl() });
const uuid = "e7412d9c-e17d-481a-9726-c1a531f42a3f";

const filtros = {
  tipoCalendarioSelecionado: uuid,
  eventoSme: true,
  dreSelecionada: "108100",
  unidadeEscolarSelecionada: "019530",
  anoLetivo: 2026,
};

afterEach(() => {
  vi.spyOn(apiSgp, "getSgp").mockRestore();
  vi.spyOn(apiSgp, "postSgp").mockRestore();
});

describe("calendarioEscolarService", () => {
  it("consulta DREs e UEs na API nova sem histórico", async () => {
    const get = vi.spyOn(apiSgp, "getSgp").mockResolvedValue({ data: [] } as never);

    await calendarioEscolarService.buscarDres();
    await calendarioEscolarService.buscarUes("108100", 5, 2026);
    await calendarioEscolarService.buscarUes("108100", null, 2026);

    expect(get).toHaveBeenNthCalledWith(1, "/abrangencia/dres", {
      ...api(),
      params: { considera_historico: false },
    });
    expect(get).toHaveBeenNthCalledWith(2, "/abrangencia/dres/108100/ues", {
      ...api(),
      params: { considera_historico: false, modalidade: 5, ano_letivo: 2026 },
    });
    expect(get).toHaveBeenNthCalledWith(3, "/abrangencia/dres/108100/ues", {
      ...api(),
      params: { considera_historico: false, ano_letivo: 2026 },
    });
  });

  it("busca calendários por nome, percorre as páginas e mapeia o contrato novo", async () => {
    const get = vi
      .spyOn(apiSgp, "getSgp")
      .mockResolvedValueOnce({
        data: {
          itens: [
            {
              codigo_uuid: uuid,
              nome: "Infantil",
              ano_letivo: 2026,
              modalidade: 3,
            },
          ],
          total_itens: 2,
        },
      } as never)
      .mockResolvedValueOnce({
        data: {
          itens: [
            {
              codigo_uuid: "9b2e7c1d-4a5f-4e8b-a1c3-6d7f8e9a0b1c",
              nome: "Fundamental",
              ano_letivo: 2026,
              modalidade: "3f1b2c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
            },
            { nome: "sem codigo" },
          ],
          total_itens: 2,
        },
      } as never);

    const resposta = await calendarioEscolarService.obterTiposCalendario("inf");

    expect(get).toHaveBeenNthCalledWith(1, "/abrangencia/calendarios", {
      ...api(),
      params: { pagina_atual: 1, tamanho_pagina: 100, nome: "inf" },
    });
    expect(get).toHaveBeenNthCalledWith(2, "/abrangencia/calendarios", {
      ...api(),
      params: { pagina_atual: 2, tamanho_pagina: 100, nome: "inf" },
    });
    expect(resposta.data).toEqual([
      { id: uuid, descricao: "Infantil", anoLetivo: 2026, modalidade: 3 },
      {
        id: "9b2e7c1d-4a5f-4e8b-a1c3-6d7f8e9a0b1c",
        descricao: "Fundamental",
        anoLetivo: 2026,
        modalidade: undefined,
      },
    ]);
  });

  it("consulta dias letivos na API nova e mantém a impressão na API antiga", async () => {
    const get = vi.spyOn(apiSgp, "getSgp").mockResolvedValue({
      data: { dias: 200, esta_abaixo_permitido: true },
    } as never);
    const post = vi.spyOn(apiSgp, "postSgp").mockResolvedValue({ data: {} } as never);

    const dias = await calendarioEscolarService.consultarDiasLetivos({
      tipoCalendarioId: uuid,
      dreId: "-99",
      ueId: "-99",
    });
    await calendarioEscolarService.consultarDiasLetivos({
      tipoCalendarioId: uuid,
      dreId: "108100",
      ueId: "019530",
    });
    await calendarioEscolarService.imprimir({
      DreCodigo: "-99",
      UeCodigo: "-99",
      TipoCalendarioId: uuid,
      EhSME: true,
    });

    expect(get).toHaveBeenNthCalledWith(
      1,
      `/calendarios/tipos/${uuid}/dias-letivos`,
      { ...api(), params: {} },
    );
    expect(get).toHaveBeenNthCalledWith(
      2,
      `/calendarios/tipos/${uuid}/dias-letivos`,
      { ...api(), params: { dre_codigo: "108100", ue_codigo: "019530" } },
    );
    expect(dias.data).toEqual({ dias: 200, estaAbaixoPermitido: true });
    expect(post).toHaveBeenCalledWith("/v1/relatorios/calendarios/impressao", {
      DreCodigo: "-99",
      UeCodigo: "-99",
      TipoCalendarioId: uuid,
      EhSME: true,
    });
  });

  it("consulta tipos e eventos do dia em snake_case e omite DRE e UE quando o filtro é Todas", async () => {
    const get = vi
      .spyOn(apiSgp, "getSgp")
      .mockResolvedValueOnce({
        data: [{ dia: 2, tipos_evento: ["Feriado"] }],
      } as never)
      .mockResolvedValueOnce({
        data: [
          {
            tipo_evento: "Feriado",
            nome: "Recesso",
            data_inicio: "2026-01-02",
            data_fim: "2026-01-05",
            dre_nome: "DRE BUTANTA",
            ue_nome: null,
            descricao: "Recesso",
          },
        ],
      } as never)
      .mockResolvedValue({ data: [] } as never);

    const tipos = await calendarioEscolarService.obterTiposEventoDoMes(1, filtros);
    const eventos = await calendarioEscolarService.obterEventosDoDia(1, 2, filtros);
    await calendarioEscolarService.obterTiposEventoDoMes(1, {
      ...filtros,
      dreSelecionada: "-99",
      unidadeEscolarSelecionada: "-99",
    });
    await calendarioEscolarService.obterEventosDoDia(1, 2, {
      ...filtros,
      dreSelecionada: "-99",
      unidadeEscolarSelecionada: "-99",
    });

    expect(get).toHaveBeenNthCalledWith(1, "/eventos/meses/1/tipos/", {
      ...api(),
      params: {
        evento_sme: true,
        tipo_calendario_uuid: uuid,
        dre_codigo: "108100",
        ue_codigo: "019530",
      },
    });
    expect(get).toHaveBeenNthCalledWith(2, "/eventos/meses/1/dias/2/", {
      ...api(),
      params: {
        evento_sme: true,
        tipo_calendario_uuid: uuid,
        dre_codigo: "108100",
        ue_codigo: "019530",
      },
    });
    expect(get).toHaveBeenNthCalledWith(3, "/eventos/meses/1/tipos/", {
      ...api(),
      params: { evento_sme: true, tipo_calendario_uuid: uuid },
    });
    expect(tipos.data).toEqual([{ dia: 2, tiposEvento: ["Feriado"] }]);
    expect(eventos.data).toEqual([
      {
        tipoEvento: "Feriado",
        nome: "Recesso",
        dataInicio: "2026-01-02",
        dataFim: "2026-01-05",
        dreNome: "DRE BUTANTA",
        ueNome: undefined,
        descricao: "Recesso",
      },
    ]);
  });

  it("normaliza o erro da API nova e encerra a paginação quando a página vem vazia", async () => {
    const get = vi
      .spyOn(apiSgp, "getSgp")
      .mockRejectedValueOnce({
        response: { data: { mensagem: "Falha na abrangência" } },
      })
      .mockRejectedValueOnce({
        response: {
          status: 404,
          data: {
            codigo: "VISAO_NAO_GERADA",
            mensagem: "A visão deste calendário ainda não foi gerada.",
            erros: [],
          },
        },
      })
      .mockResolvedValueOnce({ data: { itens: [], total_itens: 4 } } as never)
      .mockResolvedValue({ data: {} } as never);

    await expect(calendarioEscolarService.buscarDres()).rejects.toMatchObject({
      response: { data: { mensagens: ["Falha na abrangência"] } },
    });

    await expect(
      calendarioEscolarService.consultarDiasLetivos({
        tipoCalendarioId: uuid,
        dreId: "-99",
        ueId: "-99",
      }),
    ).rejects.toMatchObject({
      response: {
        data: {
          mensagens: ["A visão deste calendário ainda não foi gerada."],
        },
      },
    });

    const vazia = await calendarioEscolarService.obterTiposCalendario("");
    expect(vazia.data).toEqual([]);
    expect(get).toHaveBeenLastCalledWith("/abrangencia/calendarios", {
      ...api(),
      params: { pagina_atual: 1, tamanho_pagina: 100 },
    });

    const semLista = await calendarioEscolarService.obterTiposEventoDoMes(1, filtros);
    const semEventos = await calendarioEscolarService.obterEventosDoDia(1, 2, filtros);
    expect(semLista.data).toEqual([]);
    expect(semEventos.data).toEqual([]);
  });
});
