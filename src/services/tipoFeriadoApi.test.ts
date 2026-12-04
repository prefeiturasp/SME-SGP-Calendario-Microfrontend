import type { InternalAxiosRequestConfig } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { criarRecusa, criarRecusaComCodigo } from "../core/tipoFeriado";
import { definirSessaoApi } from "../core/servico/apiSgp";
import { configurarRequisicao, criarFonteApiTiposFeriado } from "./tipoFeriadoApi";

const criarCliente = () => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() });
const falhaHttp = (status: number, data: unknown) => ({ response: { status, data } });

const CODIGO = "5b1f3c2a-8d4e-4f6a-9b7c-1d2e3f4a5b6c";
const OUTRO_CODIGO = "6c2a4d3b-9e5f-4a7b-8c9d-2e3f4a5b6c7d";

const detalheApi = {
  codigo_uuid: CODIGO,
  nome: "Independência",
  abrangencia: 1,
  tipo: 1,
  data_feriado: "1900-09-07",
  ativo: true,
  possui_eventos: false,
  criado_em: "2026-11-24T12:48:54.214682-03:00",
  criado_por: "Sistema",
  criado_rf: "0",
  alterado_em: null,
  alterado_por: null,
  alterado_rf: null,
};
const dados = {
  nome: "Independência",
  abrangencia: 1 as const,
  tipo: 1 as const,
  dataFeriado: "1900-09-07",
  ativo: true,
};

afterEach(() => {
  globalThis.__ENV__ = undefined;
});

describe("leitura da API de tipos de feriado", () => {
  it("lista pela página da tela, sem filtros vazios, e descreve abrangência e tipo", async () => {
    const cliente = criarCliente();
    cliente.get.mockResolvedValue({
      data: {
        itens: [{ codigo_uuid: CODIGO, nome: "Aniversário de São Paulo", abrangencia: 3, tipo: 1 }],
        total_itens: 47,
        pagina_atual: 2,
        tamanho_pagina: 10,
      },
    });

    const pagina = await criarFonteApiTiposFeriado(cliente).listar({
      nome: "  são ",
      abrangencia: 3,
      tipo: 0,
      pagina: 2,
      tamanhoPagina: 10,
    });

    expect(cliente.get).toHaveBeenCalledWith("/calendarios/tipos-feriado", {
      params: { pagina_atual: 2, tamanho_pagina: 10, nome: "são", abrangencia: 3, tipo: undefined },
    });
    expect(pagina).toEqual({
      total: 47,
      itens: [
        {
          id: CODIGO,
          nome: "Aniversário de São Paulo",
          descricaoAbrangencia: "Municipal",
          descricaoTipo: "Fixo",
        },
      ],
    });
  });

  it("traduz o detalhe e mostra a auditoria no horário que a API informa, sem o fuso", async () => {
    const cliente = criarCliente();
    cliente.get.mockResolvedValue({ data: { ...detalheApi, alterado_em: "2026-11-25T08:00:00-03:00" } });

    expect(await criarFonteApiTiposFeriado(cliente).obter(CODIGO)).toEqual({
      id: CODIGO,
      nome: "Independência",
      abrangencia: 1,
      tipo: 1,
      dataFeriado: "1900-09-07",
      ativo: true,
      possuiEventos: false,
      criadoEm: "2026-11-24T12:48:54",
      criadoPor: "Sistema",
      criadoRf: "0",
      alteradoEm: "2026-11-25T08:00:00",
      alteradoPor: undefined,
      alteradoRf: undefined,
    });
    expect(cliente.get).toHaveBeenCalledWith(`/calendarios/tipos-feriado/${CODIGO}`);
  });
});

describe("gravação pela API de tipos de feriado", () => {
  it("cadastra com POST e o corpo no formato da API", async () => {
    const cliente = criarCliente();
    cliente.post.mockResolvedValue({ data: detalheApi });

    const criado = await criarFonteApiTiposFeriado(cliente).cadastrar(dados);

    expect(cliente.post).toHaveBeenCalledWith("/calendarios/tipos-feriado", {
      nome: "Independência",
      abrangencia: 1,
      tipo: 1,
      data_feriado: "1900-09-07",
      ativo: true,
    });
    expect(criado.id).toBe(CODIGO);
  });

  it("altera com PUT no código", async () => {
    const cliente = criarCliente();
    cliente.put.mockResolvedValue({ data: { ...detalheApi, nome: "Outro" } });

    const alterado = await criarFonteApiTiposFeriado(cliente).alterar(CODIGO, {
      ...dados,
      nome: "Outro",
    });

    expect(cliente.put).toHaveBeenCalledWith(
      `/calendarios/tipos-feriado/${CODIGO}`,
      expect.objectContaining({ nome: "Outro" })
    );
    expect(alterado.nome).toBe("Outro");
  });

  it("exclui um código pelo detalhe e vários com o DELETE de lote", async () => {
    const cliente = criarCliente();
    cliente.delete.mockResolvedValue({ status: 204 });
    const fonte = criarFonteApiTiposFeriado(cliente);

    await fonte.excluir([CODIGO]);
    await fonte.excluir([CODIGO, OUTRO_CODIGO]);

    expect(cliente.delete).toHaveBeenCalledWith(`/calendarios/tipos-feriado/${CODIGO}`);
    expect(cliente.delete).toHaveBeenCalledWith("/calendarios/tipos-feriado/excluir", {
      data: { codigos_uuid: [CODIGO, OUTRO_CODIGO] },
    });
    expect(cliente.post).not.toHaveBeenCalled();
  });
});

describe("erros da API de tipos de feriado", () => {
  it("repassa o código e as mensagens da validação", async () => {
    const cliente = criarCliente();
    cliente.post.mockRejectedValue(
      falhaHttp(400, {
        codigo: "TIPO_FERIADO_INVALIDO",
        mensagens: ["Informe o nome do feriado.", "Informe o tipo: Fixo ou Móvel."],
      })
    );

    await expect(criarFonteApiTiposFeriado(cliente).cadastrar(dados)).rejects.toEqual(
      criarRecusaComCodigo(400, "TIPO_FERIADO_INVALIDO", [
        "Informe o nome do feriado.",
        "Informe o tipo: Fixo ou Móvel.",
      ])
    );
  });

  it("no lote recusado, repassa o motivo de cada recusa", async () => {
    const cliente = criarCliente();
    const mensagens = [
      "Nenhum tipo de feriado foi excluído.",
      "Um ou mais tipos de feriado selecionados não existem mais.",
      "O feriado 'Tiradentes' possui eventos vinculados e não pode ser alterado nem excluído.",
    ];
    cliente.delete.mockRejectedValue(
      falhaHttp(409, { codigo: "TIPO_FERIADO_EXCLUSAO_NAO_PERMITIDA", mensagens })
    );

    await expect(
      criarFonteApiTiposFeriado(cliente).excluir([CODIGO, OUTRO_CODIGO])
    ).rejects.toEqual(criarRecusaComCodigo(409, "TIPO_FERIADO_EXCLUSAO_NAO_PERMITIDA", mensagens));
  });

  it("traduz a recusa da listagem, da consulta e da alteração", async () => {
    const cliente = criarCliente();
    cliente.get
      .mockRejectedValueOnce(
        falhaHttp(401, {
          codigo: "NOT_AUTHENTICATED",
          mensagens: ["As credenciais de autenticação não foram fornecidas."],
        })
      )
      .mockRejectedValueOnce(
        falhaHttp(404, {
          codigo: "TIPO_FERIADO_NAO_ENCONTRADO",
          mensagens: ["O tipo de feriado informado não foi encontrado."],
        })
      );
    cliente.put.mockRejectedValue(
      falhaHttp(409, {
        codigo: "TIPO_FERIADO_NOME_DUPLICADO",
        mensagens: ["O feriado 'Tiradentes' já existe."],
      })
    );
    const fonte = criarFonteApiTiposFeriado(cliente);

    await expect(
      fonte.listar({ nome: "", abrangencia: 0, tipo: 0, pagina: 1, tamanhoPagina: 10 })
    ).rejects.toEqual(
      criarRecusaComCodigo(401, "NOT_AUTHENTICATED", [
        "As credenciais de autenticação não foram fornecidas.",
      ])
    );
    await expect(fonte.obter(CODIGO)).rejects.toEqual(
      criarRecusaComCodigo(404, "TIPO_FERIADO_NAO_ENCONTRADO", [
        "O tipo de feriado informado não foi encontrado.",
      ])
    );
    await expect(fonte.alterar(CODIGO, dados)).rejects.toEqual(
      criarRecusaComCodigo(409, "TIPO_FERIADO_NOME_DUPLICADO", ["O feriado 'Tiradentes' já existe."])
    );
  });

  it("sem corpo de erro, repassa só o status", async () => {
    const cliente = criarCliente();
    cliente.delete.mockRejectedValue(falhaHttp(502, undefined));

    await expect(criarFonteApiTiposFeriado(cliente).excluir([CODIGO])).rejects.toEqual(
      criarRecusa(502)
    );
  });

  it("repassa a falha sem resposta, como uma queda de rede", async () => {
    const cliente = criarCliente();
    const quedaDeRede = new Error("Network Error");
    cliente.get.mockRejectedValue(quedaDeRede);

    await expect(criarFonteApiTiposFeriado(cliente).obter(CODIGO)).rejects.toBe(quedaDeRede);
  });
});

describe("cliente HTTP da API do Calendário", () => {
  it("usa a URL configurada e envia o token da sessão do SGP", () => {
    globalThis.__ENV__ = { VITE_CALENDARIO_API: "https://gateway.exemplo/api/v1" };
    definirSessaoApi({ token: "token-da-sessao" });

    const configuracao = configurarRequisicao({ headers: {} } as InternalAxiosRequestConfig);

    expect(configuracao.baseURL).toBe("https://gateway.exemplo/api/v1");
    expect(configuracao.headers.Authorization).toBe("Bearer token-da-sessao");
  });

  it("não envia Authorization sem sessão", () => {
    definirSessaoApi({});

    const configuracao = configurarRequisicao({ headers: {} } as InternalAxiosRequestConfig);

    expect(configuracao.headers.Authorization).toBeUndefined();
  });
});
