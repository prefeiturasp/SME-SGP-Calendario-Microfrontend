import { beforeEach, describe, expect, it, vi } from "vitest";
import { Modalidade, ModalidadeTipoCalendario } from "../core/constantes";
import { definirUrlApiCalendario } from "../config";

vi.mock("../core/servico/apiSgp", () => ({
  getSgp: vi.fn(),
  postSgp: vi.fn(),
  putSgp: vi.fn(),
  deleteSgp: vi.fn(),
}));

import { deleteSgp, getSgp, postSgp, putSgp } from "../core/servico/apiSgp";
import { abrangenciaService } from "./abrangenciaService";
import { calendarioService } from "./calendarioService";
import { periodoEscolarService } from "./periodoEscolarService";
import { periodoFechamentoService } from "./periodoFechamentoService";

const get = vi.mocked(getSgp);
const post = vi.mocked(postSgp);
const put = vi.mocked(putSgp);
const remover = vi.mocked(deleteSgp);

describe("serviços HTTP do calendário", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    definirUrlApiCalendario("https://calendar-api.test/api/v1/");
  });

  it("consulta tipos/modalidades e envia os contratos da API nova", async () => {
    get.mockResolvedValue({
      data: {
        itens: [],
        total_itens: 0,
        pagina_atual: 1,
        tamanho_pagina: 100,
      },
    } as never);

    await calendarioService.listarTiposCalendario(2, 20);
    await calendarioService.listarModalidades();
    await calendarioService.obterTiposCalendarioAutoComplete("fund");
    await calendarioService.obterTipoCalendario("uuid-4");
    calendarioService.salvarTipoCalendario({
      id: "uuid-4",
      anoLetivo: 2026,
      nome: "Calendário",
      modalidade: "uuid-modalidade",
      periodo: 1,
      situacao: true,
      semestre: null,
    });
    calendarioService.salvarTipoCalendario({
      anoLetivo: 2026,
      nome: "Calendário novo",
      modalidade: "uuid-modalidade",
      periodo: 2,
      situacao: true,
      semestre: 1,
    });
    await calendarioService.excluirTiposCalendario(["uuid-4", "uuid-5"]);
    abrangenciaService.buscarTodosAnosLetivos();

    expect(get).toHaveBeenCalledWith(
      "/calendarios/tipos",
      expect.objectContaining({ params: { pagina_atual: 2, tamanho_pagina: 20 } }),
    );
    expect(get).toHaveBeenCalledWith(
      "/calendarios/modalidades",
      expect.objectContaining({ params: { pagina_atual: 1, tamanho_pagina: 10 } }),
    );
    expect(get).toHaveBeenCalledWith(
      "/calendarios/tipos/uuid-4",
      expect.objectContaining({ baseURL: "https://calendar-api.test/api/v1" }),
    );
    expect(put).toHaveBeenCalledWith(
      "/calendarios/tipos/uuid-4",
      {
        codigo_uuid: "uuid-4",
        ano_letivo: 2026,
        nome: "Calendário",
        modalidade: "uuid-modalidade",
        periodo: 1,
        situacao: true,
        semestre: null,
      },
      expect.objectContaining({ baseURL: "https://calendar-api.test/api/v1" }),
    );
    expect(post).toHaveBeenCalledWith(
      "/calendarios/tipos",
      {
        ano_letivo: 2026,
        nome: "Calendário novo",
        modalidade: "uuid-modalidade",
        periodo: 2,
        situacao: true,
        semestre: 1,
      },
      expect.objectContaining({ baseURL: "https://calendar-api.test/api/v1" }),
    );
    expect(remover).toHaveBeenCalledWith(
      "/calendarios/tipos/excluir",
      { codigos_uuid: ["uuid-4", "uuid-5"] },
      expect.objectContaining({ baseURL: "https://calendar-api.test/api/v1" }),
    );
    expect(get).toHaveBeenCalledWith(
      "/calendarios/tipos",
      expect.objectContaining({ params: { pagina_atual: 1, tamanho_pagina: 100 } }),
    );
    expect(get).toHaveBeenCalledWith("/v1/abrangencias/false/anos-letivos-todos");
    expect(calendarioService.converterModalidade(ModalidadeTipoCalendario.EJA)).toBe(
      Modalidade.EJA,
    );
    expect(
      calendarioService.converterModalidade(ModalidadeTipoCalendario.FUNDAMENTAL_MEDIO),
    ).toBe(Modalidade.FUNDAMENTAL);
  });

  it("consulta tipos de calendário para autocomplete sem termo", async () => {
    get.mockResolvedValue({
      data: {
        itens: [],
        total_itens: 0,
        pagina_atual: 1,
        tamanho_pagina: 100,
      },
    } as never);
    await calendarioService.obterTiposCalendarioAutoComplete();

    expect(get).toHaveBeenCalledWith(
      "/calendarios/tipos",
      expect.objectContaining({ params: { pagina_atual: 1, tamanho_pagina: 100 } }),
    );
  });

  it("busca todas as páginas dos calendários da abrangência e filtra pelo nome", async () => {
    const calendario = (codigo: string, nome: string) => ({
      codigo_uuid: codigo,
      nome,
      ano_letivo: 2026,
      periodo: 2,
      descricao_periodo: "Semestral",
      modalidade: "uuid-eja",
      semestre: 1,
      situacao: true,
    });
    get.mockImplementation(async (rota, config) => {
      if (rota === "/calendarios/modalidades") {
        return {
          data: {
            itens: [{ codigo_uuid: "uuid-eja", descricao: "EJA" }],
            total_itens: 1,
            pagina_atual: 1,
            tamanho_pagina: 10,
          },
        } as never;
      }
      const pagina = Number(config?.params?.pagina_atual);
      return {
        data: {
          itens: [
            pagina === 1
              ? calendario("uuid-1", "Calendário EJA 2026")
              : calendario("uuid-2", "Calendario Fundamental 2026"),
          ],
          total_itens: 2,
          pagina_atual: pagina,
          tamanho_pagina: 100,
        },
      } as never;
    });

    const resposta = await calendarioService.obterCalendariosDaAbrangencia("calendário eja");

    expect(get).toHaveBeenCalledWith("/abrangencia/calendarios", {
      baseURL: "https://calendar-api.test/api/v1",
      params: { pagina_atual: 1, tamanho_pagina: 100 },
    });
    expect(get).toHaveBeenCalledWith(
      "/abrangencia/calendarios",
      expect.objectContaining({ params: { pagina_atual: 2, tamanho_pagina: 100 } }),
    );
    expect(get).not.toHaveBeenCalledWith("/calendarios/tipos", expect.anything());
    expect(resposta.data).toEqual([
      expect.objectContaining({
        id: "uuid-1",
        descricao: "Calendário EJA 2026",
        anoLetivo: 2026,
        modalidadeLegada: ModalidadeTipoCalendario.EJA,
      }),
    ]);
  });

  it("mapeia a resposta paginada e identifica modalidade legada pelo nome", async () => {
    get
      .mockResolvedValueOnce({
        data: {
          itens: [
            {
              codigo_uuid: "uuid-tipo",
              nome: "Calendário EJA",
              ano_letivo: 2026,
              periodo: 2,
              descricao_periodo: "Semestral",
              modalidade: "uuid-eja",
              semestre: 1,
              situacao: true,
              possui_eventos: false,
              criado_rf: "123",
            },
          ],
          total_itens: 1,
          pagina_atual: 1,
          tamanho_pagina: 10,
        },
      } as never)
      .mockResolvedValueOnce({
        data: {
          itens: [{ codigo_uuid: "uuid-eja", descricao: "Educação EJA" }],
          total_itens: 1,
          pagina_atual: 1,
          tamanho_pagina: 10,
        },
      } as never);

    const resposta = await calendarioService.listarTiposCalendario();

    expect(resposta.data).toEqual({
      itens: [
        expect.objectContaining({
          id: "uuid-tipo",
          nome: "Calendário EJA",
          anoLetivo: 2026,
          modalidade: "uuid-eja",
          modalidadeLegada: ModalidadeTipoCalendario.EJA,
          periodo: 2,
          semestre: 1,
          criadoRF: "123",
        }),
      ],
      totalItens: 1,
      paginaAtual: 1,
      tamanhoPagina: 10,
    });
    expect(calendarioService.modalidadeExigeSemestre("EJA")).toBe(true);
    expect(calendarioService.modalidadeExigeSemestre("CELP")).toBe(true);
    expect(calendarioService.modalidadeExigeSemestre(" eja ")).toBe(true);
    expect(calendarioService.modalidadeExigeSemestre("Educação EJA")).toBe(
      false,
    );
    expect(calendarioService.modalidadeExigeSemestre("Fundamental/Médio")).toBe(
      false,
    );
  });

  it("usa o endpoint do MS para fechamento e abertura", async () => {
    const fechamento = {
      id: 0,
      tipoCalendarioId: "uuid-calendario",
      fechamentosBimestres: [],
    };
    get.mockResolvedValue({ data: fechamento } as never);
    post.mockResolvedValue({ data: undefined } as never);

    await periodoFechamentoService.obterPorTipoCalendario("uuid-calendario");
    await periodoFechamentoService.salvar(fechamento);

    expect(get).toHaveBeenCalledWith(
      "/periodos/fechamentos/aberturas",
      expect.objectContaining({
        baseURL: "https://calendar-api.test/api/v1",
        params: { tipoCalendarioId: "uuid-calendario", aplicacao: 1 },
      }),
    );
    expect(post).toHaveBeenCalledWith(
      "/periodos/fechamentos/aberturas",
      expect.objectContaining({
        tipoCalendarioId: "uuid-calendario",
        aplicacao: 1,
      }),
      { baseURL: "https://calendar-api.test/api/v1" },
    );
  });

  it("consulta calendários da abrangência e os respectivos bimestres", async () => {
    get
      .mockResolvedValueOnce({
        data: {
          itens: [],
          total_itens: 0,
          pagina_atual: 1,
          tamanho_pagina: 100,
        },
      } as never)
      .mockResolvedValueOnce({
        data: {
          tipo_calendario: "uuid-calendario",
          ano_letivo: 2026,
          cadastrado: false,
          quantidade_bimestres: 4,
          periodos: [],
          criado_em: null,
          criado_por: null,
          criado_rf: null,
          alterado_em: null,
          alterado_por: null,
          alterado_rf: null,
        },
      } as never);

    await periodoEscolarService.listarCalendarios();
    await periodoEscolarService.obterPorTipoCalendario("uuid-calendario");

    expect(get).toHaveBeenCalledWith("/abrangencia/calendarios", {
      baseURL: "https://calendar-api.test/api/v1",
      params: { pagina_atual: 1, tamanho_pagina: 100 },
    });
    expect(get).toHaveBeenCalledWith(
      "/bimestres/calendarios/uuid-calendario",
      { baseURL: "https://calendar-api.test/api/v1" },
    );
  });

  it("busca DRE e UE na abrangência atual", () => {
    abrangenciaService.buscarDres();
    abrangenciaService.buscarUes("10", 5, true, 2026);
    expect(get).toHaveBeenCalledWith("/v1/abrangencias/false/dres");
    expect(get).toHaveBeenCalledWith("/v1/abrangencias/true/dres/10/ues", {
      params: { modalidade: 5, anoLetivo: 2026 },
    });
  });
});
