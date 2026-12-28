import { beforeEach, describe, expect, it, vi } from "vitest";
import { definirUrlApiCalendario } from "../config";
import { Modalidade, ModalidadeTipoCalendario } from "../core/constantes";

vi.mock("../core/servico/apiSgp", () => ({
  getSgp: vi.fn(),
  postSgp: vi.fn(),
  putSgp: vi.fn(),
  deleteSgp: vi.fn(),
}));

import { deleteSgp, getSgp, postSgp, putSgp } from "../core/servico/apiSgp";
import type { PayloadEvento } from "../types/eventos";
import { eventoService } from "./eventoService";

const get = vi.mocked(getSgp);
const post = vi.mocked(postSgp);
const put = vi.mocked(putSgp);
const remover = vi.mocked(deleteSgp);

const BASE = "https://calendario.test/api/v1";
const CALENDARIO = "00000000-0000-4000-8000-000000000011";
const EVENTO = "00000000-0000-4000-8000-000000000005";
const config = { baseURL: BASE };

const pagina = (itens: unknown[], total = itens.length) => ({
  data: { itens, total_itens: total, pagina_atual: 1, tamanho_pagina: 100 },
  status: 200,
});

const payload: PayloadEvento = {
  tipoCalendarioId: CALENDARIO,
  dreId: "",
  ueId: "",
  nome: "Evento fictício",
  tipoEventoId: "8",
  dataInicio: new Date(2026, 2, 10),
  dataFim: null,
  letivo: 1,
  recorrenciaEventos: null,
  tiposCalendarioParaCopiar: [],
};

describe("eventoService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    definirUrlApiCalendario(`${BASE}/`);
  });

  it("lista os eventos pela API do Calendário e converte a página", async () => {
    get.mockResolvedValue(pagina([], 0) as never);

    const resposta = await eventoService.listar(1, 10, { tipoCalendarioId: CALENDARIO });

    expect(resposta).toEqual({ status: 200, data: { items: [], totalRegistros: 0 } });
    expect(get).toHaveBeenCalledWith("/eventos/", {
      ...config,
      params: expect.objectContaining({
        pagina_atual: 1,
        tamanho_pagina: 10,
        tipo_calendario_uuid: CALENDARIO,
      }),
    });
  });

  it("consulta o evento pelo código UUID", async () => {
    get.mockResolvedValue({
      status: 200,
      data: { codigo_uuid: EVENTO, tipo_calendario_uuid: CALENDARIO, data_inicio: "2026-03-10" },
    } as never);

    const resposta = await eventoService.obterPorId(EVENTO);

    expect(get).toHaveBeenCalledWith(`/eventos/${EVENTO}/`, config);
    expect(resposta.data).toMatchObject({ id: EVENTO, tipoCalendarioId: CALENDARIO });
  });

  it("cadastra com POST e altera com PUT", async () => {
    post.mockResolvedValue({ status: 200, data: [] } as never);
    put.mockResolvedValue({ status: 200, data: [] } as never);

    await eventoService.salvar(0, payload);
    await eventoService.salvar(EVENTO, payload);

    expect(post).toHaveBeenCalledWith(
      "/eventos/",
      expect.objectContaining({ tipo_calendario_uuid: CALENDARIO, tipo_evento_id: 8 }),
      config,
    );
    expect(put).toHaveBeenCalledWith(`/eventos/${EVENTO}/`, expect.any(Object), config);
  });

  it("exclui pelos códigos UUID", async () => {
    remover.mockResolvedValue({ status: 200, data: [] } as never);

    await eventoService.deletar([EVENTO]);

    expect(remover).toHaveBeenCalledWith("/eventos/", { codigos_uuid: [EVENTO] }, config);
  });

  it("busca só os tipos de evento ativos, em todas as páginas", async () => {
    const tipo = (id: number, ativo = true) => ({
      id,
      descricao: `Tipo ${id}`,
      local_ocorrencia: 5,
      tipo_data: 1,
      letivo: 1,
      ativo,
    });
    get
      .mockResolvedValueOnce(pagina([tipo(1), tipo(3, false)], 3) as never)
      .mockResolvedValueOnce(pagina([tipo(2)], 3) as never);

    const resposta = await eventoService.obterTiposEventoCadastro();

    expect(resposta.data.items.map((item) => item.id)).toEqual([1, 2]);
    expect(get).toHaveBeenNthCalledWith(2, "/eventos/tipos-de-evento/", {
      ...config,
      params: { pagina_atual: 2, tamanho_pagina: 100 },
    });
  });

  it("lista os feriados pelo código UUID", async () => {
    get.mockResolvedValue(
      pagina([{ codigo_uuid: "00000000-0000-4000-8000-000000000021", nome: "Feriado" }]) as never,
    );

    const resposta = await eventoService.obterFeriados();

    expect(resposta.data).toEqual([{ id: "00000000-0000-4000-8000-000000000021", nome: "Feriado" }]);
    expect(get.mock.calls[0][0]).toBe("/calendarios/tipos-feriado");
  });

  it("monta os bimestres do calendário", async () => {
    get.mockResolvedValue({ status: 200, data: { quantidade_bimestres: 2 } } as never);

    const resposta = await eventoService.obterBimestres(CALENDARIO);

    expect(get).toHaveBeenCalledWith(`/bimestres/calendarios/${CALENDARIO}`, config);
    expect(resposta.data).toHaveLength(2);
  });

  it("entrega o erro da API com as mensagens preenchidas", async () => {
    const falha = {
      response: {
        status: 400,
        data: { codigo: "VALIDACAO", erros: [{ campo: "nome", mensagem: "Informe o nome." }] },
      },
    };
    post.mockRejectedValue(falha);

    await expect(eventoService.salvar(0, payload)).rejects.toMatchObject({
      response: { status: 400, data: { mensagens: ["Informe o nome."] } },
    });
  });

  it("junta as DREs atuais e históricas sem repetir", async () => {
    get.mockImplementation(((_rota: string, opcoes: { params: { considera_historico: boolean } }) =>
      Promise.resolve({
        data: opcoes.params.considera_historico
          ? [{ codigo: "1" }, { codigo: "2" }]
          : [{ codigo: "1" }],
      })) as never);

    expect((await eventoService.buscarDres()).data).toEqual([{ codigo: "1" }]);
    expect((await eventoService.buscarDres(true)).data).toEqual([{ codigo: "1" }, { codigo: "2" }]);
  });

  it("busca as UEs pela modalidade e pelo ano do calendário", async () => {
    get.mockResolvedValue({ data: [] } as never);

    await eventoService.buscarUes("100000", {
      anoLetivo: 2026,
      modalidadeLegada: ModalidadeTipoCalendario.EJA,
    });

    expect(get).toHaveBeenCalledWith("/abrangencia/dres/100000/ues", {
      ...config,
      params: { considera_historico: false, modalidade: Modalidade.EJA, ano_letivo: 2026 },
    });
  });
});
