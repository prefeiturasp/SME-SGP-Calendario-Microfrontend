import { beforeEach, describe, expect, it, vi } from "vitest";
import { definirUrlApiCalendario } from "../config";
import { ModalidadeTipoCalendario } from "../core/constantes";
import { MENSAGENS_REABERTURA } from "../core/fechamentoReabertura";

vi.mock("../core/servico/apiSgp", () => ({
  getSgp: vi.fn(),
  postSgp: vi.fn(),
  putSgp: vi.fn(),
  deleteSgp: vi.fn(),
}));

import { deleteSgp, getSgp, postSgp, putSgp } from "../core/servico/apiSgp";
import { criarFonteApiFechamentoReabertura } from "./fechamentoReaberturaApi";

const get = vi.mocked(getSgp);
const post = vi.mocked(postSgp);
const put = vi.mocked(putSgp);
const remover = vi.mocked(deleteSgp);

const BASE = "https://calendario.test/api/v1";
const config = { baseURL: BASE };
const CODIGO = "5b1f3c2a-8d4e-4f6a-9b7c-1d2e3f4a5b6c";
const OUTRO_CODIGO = "6c2a4d3b-9e5f-4a7b-8c9d-2e3f4a5b6c7d";
const CALENDARIO = "7d3b5e4c-0f6a-4b8c-9d0e-3f4a5b6c7d8e";

const criarDependencias = () => ({
  calendarios: {
    obterCalendariosDaAbrangencia: vi.fn(),
    converterModalidade: vi.fn(),
  },
  abrangencias: { listarDres: vi.fn(), listarUes: vi.fn() },
});
const criarFonte = (dependencias = criarDependencias()) =>
  criarFonteApiFechamentoReabertura(dependencias);
const respostaHttp = (status: number, data: unknown) => ({ status, data }) as never;
const falhaHttp = (status: number, data: unknown) =>
  Object.assign(new Error(`Request failed with status code ${status}`), {
    response: { status, data },
  });
const respostaDeErro = (status: number, codigo: string, mensagens: string[]) => ({
  response: { status, data: { codigo, mensagens } },
});

const itemApi = {
  codigo_uuid: CODIGO,
  descricao: "Reabertura da rede",
  data_inicio: "2026-07-04",
  data_fim: "2026-09-14",
  bimestres: [1, 3],
  quantidade_bimestres_calendario: 4,
};

const detalheApi = {
  ...itemApi,
  tipo_calendario_uuid: CALENDARIO,
  dre_codigo: "108100",
  ue_codigo: "094765",
  abrangencia: "UE",
  criado_em: "2026-12-09T10:15:30-03:00",
  criado_por: "Pessoa de Teste",
  criado_rf: "000123",
  alterado_em: null,
  alterado_por: null,
  alterado_rf: null,
};

const cadastro = {
  tipoCalendarioId: CALENDARIO,
  dreCodigo: "",
  ueCodigo: "",
  descricao: "Reabertura da rede",
  inicio: new Date(2026, 6, 4),
  fim: new Date(2026, 8, 14),
  bimestres: [1, 2],
};

beforeEach(() => {
  vi.clearAllMocks();
  definirUrlApiCalendario(`${BASE}/`);
});

describe("leitura da API de reaberturas", () => {
  it("lista o escopo do filtro e converte os itens", async () => {
    get.mockResolvedValue(
      respostaHttp(200, {
        itens: [itemApi, { ...itemApi, codigo_uuid: OUTRO_CODIGO, descricao: null, bimestres: [2], quantidade_bimestres_calendario: 2 }],
        total_itens: 12,
      }),
    );

    const resposta = await criarFonte().listar(2, 10, {
      tipoCalendarioId: CALENDARIO,
      dreCodigo: "108100",
      ueCodigo: "",
    });

    expect(get).toHaveBeenCalledWith("/reaberturas/", {
      ...config,
      params: {
        tipo_calendario_uuid: CALENDARIO,
        dre_codigo: "108100",
        ue_codigo: undefined,
        pagina_atual: 2,
        tamanho_pagina: 10,
      },
    });
    expect(resposta.data.totalRegistros).toBe(12);
    expect(resposta.data.items).toEqual([
      {
        id: CODIGO,
        tipoCalendarioId: CALENDARIO,
        dreCodigo: "108100",
        ueCodigo: undefined,
        descricao: "Reabertura da rede",
        dataInicio: "2026-07-04",
        dataFim: "2026-09-14",
        bimestres: [true, false, true, false],
      },
      expect.objectContaining({ id: OUTRO_CODIGO, descricao: "", bimestres: [false, true] }),
    ]);
  });

  it("consulta o detalhe pelo código com a barra final", async () => {
    get.mockResolvedValue(respostaHttp(200, detalheApi));

    const resposta = await criarFonte().obterPorId(CODIGO);

    expect(get).toHaveBeenCalledWith(`/reaberturas/${CODIGO}/`, config);
    expect(resposta.data).toEqual({
      id: CODIGO,
      tipoCalendarioId: CALENDARIO,
      dreCodigo: "108100",
      ueCodigo: "094765",
      descricao: "Reabertura da rede",
      dataInicio: "2026-07-04",
      dataFim: "2026-09-14",
      bimestres: [true, false, true, false],
      criadoEm: "2026-12-09T10:15:30",
      criadoPor: "Pessoa de Teste",
      criadoRf: "000123",
      alteradoEm: undefined,
      alteradoPor: undefined,
      alteradoRf: undefined,
    });
  });

  it("deixa DRE e UE indefinidas na reabertura da rede", async () => {
    get.mockResolvedValue(respostaHttp(200, { ...detalheApi, dre_codigo: null, ue_codigo: null }));

    const { data } = await criarFonte().obterPorId(CODIGO);

    expect(data.dreCodigo).toBeUndefined();
    expect(data.ueCodigo).toBeUndefined();
  });
});

describe("gravação pela API de reaberturas", () => {
  it("cadastra com as datas no formato da API e a rede sem DRE e UE", async () => {
    post.mockResolvedValue(respostaHttp(201, detalheApi));

    const resposta = await criarFonte().salvar(cadastro);

    expect(post).toHaveBeenCalledWith(
      "/reaberturas/",
      {
        tipo_calendario_uuid: CALENDARIO,
        dre_codigo: null,
        ue_codigo: null,
        descricao: "Reabertura da rede",
        data_inicio: "2026-07-04",
        data_fim: "2026-09-14",
        bimestres: [1, 2],
      },
      config,
    );
    expect(resposta).toEqual({ data: MENSAGENS_REABERTURA.cadastrada, status: 201 });
  });

  it("altera pelo código com a barra final", async () => {
    put.mockResolvedValue(respostaHttp(200, detalheApi));

    const resposta = await criarFonte().salvar({
      ...cadastro,
      id: CODIGO,
      dreCodigo: "108100",
      ueCodigo: "094765",
    });

    expect(put).toHaveBeenCalledWith(
      `/reaberturas/${CODIGO}/`,
      expect.objectContaining({ dre_codigo: "108100", ue_codigo: "094765" }),
      config,
    );
    expect(post).not.toHaveBeenCalled();
    expect(resposta).toEqual({ data: MENSAGENS_REABERTURA.alterada, status: 200 });
  });

  it("exclui o lote pelo corpo da requisição", async () => {
    remover.mockResolvedValue(respostaHttp(204, ""));

    const resposta = await criarFonte().deletar([CODIGO, OUTRO_CODIGO]);

    expect(remover).toHaveBeenCalledWith(
      "/reaberturas/",
      { codigos_uuid: [CODIGO, OUTRO_CODIGO] },
      config,
    );
    expect(resposta).toEqual({ data: MENSAGENS_REABERTURA.excluida, status: 204 });
  });
});

describe("erros da API de reaberturas", () => {
  it("mostra a mensagem do erro de regra", async () => {
    const mensagem =
      "Não é possível persistir pois já existe uma reabertura cadastrada que começa em 04/07/2026 e termina em 14/09/2026";
    post.mockRejectedValue(
      falhaHttp(400, { codigo: "SOBREPOSICAO_REABERTURA", mensagem, erros: [] }),
    );

    await expect(criarFonte().salvar(cadastro)).rejects.toMatchObject(
      respostaDeErro(400, "SOBREPOSICAO_REABERTURA", [mensagem]),
    );
  });

  it("mostra a mensagem de cada campo inválido", async () => {
    put.mockRejectedValue(
      falhaHttp(400, {
        codigo: "VALIDACAO",
        mensagem: "Existem campos inválidos.",
        erros: [
          { campo: "data_inicio", codigo: "invalid", mensagem: "Formato de data inválido." },
          { campo: "bimestres", codigo: "item_invalido", mensagem: "Informe os bimestres como números inteiros." },
        ],
      }),
    );

    await expect(criarFonte().salvar({ ...cadastro, id: CODIGO })).rejects.toMatchObject(
      respostaDeErro(400, "VALIDACAO", [
        "Formato de data inválido.",
        "Informe os bimestres como números inteiros.",
      ]),
    );
  });

  it("mantém as mensagens da recusa de acesso", async () => {
    const recusa = {
      codigo: "PERMISSION_DENIED",
      mensagens: ["O perfil ativo não tem permissão para esta ação."],
    };
    get.mockRejectedValue(falhaHttp(403, recusa));

    await expect(
      criarFonte().listar(1, 10, { tipoCalendarioId: CALENDARIO }),
    ).rejects.toMatchObject(respostaDeErro(403, recusa.codigo, recusa.mensagens));
  });

  it("traduz o 404 da reabertura inexistente", async () => {
    const mensagem = "Não foi possível localizar esta Reabertura de Fechamento.";
    get.mockRejectedValue(
      falhaHttp(404, { codigo: "REABERTURA_NAO_ENCONTRADA", mensagem, erros: [] }),
    );

    await expect(criarFonte().obterPorId(CODIGO)).rejects.toMatchObject(
      respostaDeErro(404, "REABERTURA_NAO_ENCONTRADA", [mensagem]),
    );
  });

  it("repassa a falha sem resposta HTTP", async () => {
    const quedaDeRede = new Error("Network Error");
    remover.mockRejectedValue(quedaDeRede);

    await expect(criarFonte().deletar([CODIGO])).rejects.toBe(quedaDeRede);
  });
});

describe("dados auxiliares das telas de reabertura", () => {
  it("lista os calendários da abrangência do perfil", async () => {
    const dependencias = criarDependencias();
    const calendarios = [{ id: CALENDARIO, descricao: "Calendário 2026" }];
    dependencias.calendarios.obterCalendariosDaAbrangencia.mockResolvedValue({
      data: calendarios,
    });

    const resposta = await criarFonte(dependencias).listarCalendarios("2026");

    expect(dependencias.calendarios.obterCalendariosDaAbrangencia).toHaveBeenCalledWith("2026");
    expect(resposta.data).toBe(calendarios);
  });

  it("junta as DREs atuais e históricas do perfil", async () => {
    const dependencias = criarDependencias();
    dependencias.abrangencias.listarDres
      .mockResolvedValueOnce({ data: [{ codigo: "108100", nome: "DRE BUTANTA" }] })
      .mockResolvedValueOnce({
        data: [
          { codigo: "108100", nome: "DRE BUTANTA" },
          { codigo: "108200", nome: "DRE CAMPO LIMPO" },
        ],
      });

    const resposta = await criarFonte(dependencias).listarDres();

    expect(dependencias.abrangencias.listarDres).toHaveBeenNthCalledWith(1, false);
    expect(dependencias.abrangencias.listarDres).toHaveBeenNthCalledWith(2, true);
    expect(resposta.data).toEqual([
      { codigo: "108100", nome: "DRE BUTANTA" },
      { codigo: "108200", nome: "DRE CAMPO LIMPO" },
    ]);
  });

  it("junta as UEs atuais e históricas da DRE na modalidade do calendário", async () => {
    const dependencias = criarDependencias();
    dependencias.calendarios.converterModalidade.mockReturnValue(3);
    dependencias.abrangencias.listarUes
      .mockResolvedValueOnce({ data: [{ codigo: "1", nome: "EMEF A" }] })
      .mockResolvedValueOnce({
        data: [
          { codigo: "1", nome: "EMEF A" },
          { codigo: "2", nome: "EMEF B" },
        ],
      });

    const resposta = await criarFonte(dependencias).listarUes("108100", {
      id: CALENDARIO,
      descricao: "Calendário EJA",
      modalidadeLegada: ModalidadeTipoCalendario.EJA,
      anoLetivo: 2026,
    });

    expect(dependencias.calendarios.converterModalidade).toHaveBeenCalledWith(
      ModalidadeTipoCalendario.EJA,
    );
    expect(dependencias.abrangencias.listarUes).toHaveBeenNthCalledWith(1, "108100", 3, false, 2026);
    expect(dependencias.abrangencias.listarUes).toHaveBeenNthCalledWith(2, "108100", 3, true, 2026);
    expect(resposta.data).toEqual([
      { codigo: "1", nome: "EMEF A" },
      { codigo: "2", nome: "EMEF B" },
    ]);
  });

  it("mostra a mensagem da abrangência indisponível nas listas", async () => {
    const dependencias = criarDependencias();
    const mensagem =
      "Não foi possível confirmar a abrangência do usuário. Tente novamente em instantes.";
    const falha = falhaHttp(503, { codigo: "ABRANGENCIA_INDISPONIVEL", mensagem, erros: [] });
    dependencias.calendarios.obterCalendariosDaAbrangencia.mockRejectedValue(falha);
    dependencias.abrangencias.listarDres.mockRejectedValue(falha);
    dependencias.abrangencias.listarUes.mockRejectedValue(falha);
    const fonte = criarFonte(dependencias);
    const esperado = respostaDeErro(503, "ABRANGENCIA_INDISPONIVEL", [mensagem]);

    await expect(fonte.listarCalendarios()).rejects.toMatchObject(esperado);
    await expect(fonte.listarDres()).rejects.toMatchObject(esperado);
    await expect(
      fonte.listarUes("108100", { id: CALENDARIO, descricao: "Calendário", anoLetivo: 2026 }),
    ).rejects.toMatchObject(esperado);
  });
});
