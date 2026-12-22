import { beforeEach, describe, expect, it, vi } from "vitest";
import { criarFonteApiPeriodosEscolares, type BimestresApi } from "./periodoEscolarService";
import type { CadastroPeriodosEscolares } from "../core/periodoEscolar";

const cliente = { get: vi.fn(), post: vi.fn(), put: vi.fn() };
const fonte = criarFonteApiPeriodosEscolares(cliente);
const uuid = "f5f83cf1-2d38-40c6-a2eb-b564e578d520";
const resposta = (cadastrado = true): BimestresApi => ({
  tipo_calendario: uuid, ano_letivo: 2026, quantidade_bimestres: 2, cadastrado,
  periodos: [1, 2].map((bimestre) => ({
    codigo_uuid: cadastrado ? `uuid-${bimestre}` : null, bimestre,
    periodo_inicio: cadastrado ? "2026-02-04" : null,
    periodo_fim: cadastrado ? "2026-04-30" : null,
  })),
  criado_em: cadastrado ? "2026-12-08T12:30:00Z" : null,
  criado_por: cadastrado ? "Maria" : null, criado_rf: cadastrado ? "123" : null,
  alterado_em: null, alterado_por: null, alterado_rf: null,
});
const cadastro = (editar = false): CadastroPeriodosEscolares => ({
  tipoCalendario: uuid,
  periodos: [1, 2].map((bimestre) => ({
    id: editar ? `uuid-${bimestre}` : 0, bimestre,
    periodoInicio: new Date(2026, 1, 4), periodoFim: new Date(2026, 3, 30),
  })),
});
beforeEach(() => { vi.resetAllMocks(); });

describe("adaptador real de períodos escolares", () => {
  it("busca todas as páginas da API e filtra sem perder UUID e duração", async () => {
    cliente.get.mockResolvedValueOnce({ data: { total_itens: 2, itens: [{
      codigo_uuid: uuid, nome: "Calendário Anual", ano_letivo: 2026, periodo: 1,
    }] } }).mockResolvedValueOnce({ data: { total_itens: 2, itens: [{
      codigo_uuid: "semestral", nome: "Calendário EJA", ano_letivo: 2026, periodo: 2,
    }] } });
    expect(await fonte.listarCalendarios("  CALENDARIO  ")).toMatchObject([
      { id: uuid, descricao: "Calendário Anual", periodo: 1 },
      { id: "semestral", periodo: 2 },
    ]);
    expect(cliente.get).toHaveBeenNthCalledWith(1, "/abrangencia/calendarios", {
      params: { pagina_atual: 1, tamanho_pagina: 100 },
    });
    expect(cliente.get).toHaveBeenNthCalledWith(2, "/abrangencia/calendarios", {
      params: { pagina_atual: 2, tamanho_pagina: 100 },
    });
  });
  it("devolve grade vazia quando a API indica que não há cadastro", async () => {
    cliente.get.mockResolvedValue({ data: resposta(false) });
    expect(await fonte.obterPorTipoCalendario(uuid)).toMatchObject({ periodos: [], criadoEm: undefined });
  });
  it("mapeia UUIDs, datas e auditoria reais sem transformar o horário", async () => {
    cliente.get.mockResolvedValue({ data: { ...resposta(), alterado_por: "Joana", alterado_rf: "456", alterado_em: "2026-12-08T14:00:00Z" } });
    expect(await fonte.obterPorTipoCalendario(uuid)).toMatchObject({
      tipoCalendario: uuid, criadoPor: "Maria", criadoRF: "123", criadoEm: "2026-12-08T12:30:00Z",
      alteradoPor: "Joana", alteradoRF: "456", alteradoEm: "2026-12-08T14:00:00Z",
      periodos: [{ id: "uuid-1", bimestre: 1, periodoInicio: "2026-02-04" }, { id: "uuid-2" }],
    });
  });
  it.each([false, true])("envia o lote em uma única escrita; edição=%s", async (editar) => {
    const dados = cadastro(editar);
    const original = structuredClone(dados);
    cliente.post.mockResolvedValue({ data: resposta() });
    cliente.put.mockResolvedValue({ data: resposta() });
    await fonte.salvar(dados);
    const operacao = editar ? cliente.put : cliente.post;
    expect(operacao).toHaveBeenCalledTimes(1);
    expect(operacao).toHaveBeenCalledWith(`/bimestres/calendarios/${uuid}`, {
      periodos: [1, 2].map((bimestre) => ({ bimestre, periodo_inicio: "2026-02-04", periodo_fim: "2026-04-30" })),
    });
    expect(editar ? cliente.post : cliente.put).not.toHaveBeenCalled();
    expect(cliente.get).not.toHaveBeenCalled();
    expect(dados).toEqual(original);
  });
  it.each(["detalhes", "erros"])("preserva código e aponta bimestre/campo em %s", async (chave) => {
    cliente.put.mockRejectedValue({ response: { status: 400, data: {
      codigo: "BIMESTRES_INVALIDOS", mensagens: ["Datas sobrepostas."],
      [chave]: [{ codigo: "SOBREPOSICAO", mensagem: "Datas sobrepostas.", bimestre: 2, campo: "periodo_inicio" }],
    } } });
    await expect(fonte.salvar(cadastro(true))).rejects.toMatchObject({
      campos: { segundoBimestreDataInicial: "SOBREPOSICAO: Datas sobrepostas." },
      response: { status: 400, data: { mensagens: ["BIMESTRES_INVALIDOS: Datas sobrepostas."] } },
    });
    expect(cliente.put).toHaveBeenCalledTimes(1);
  });
  it.each([401, 403, 404, 409, 503])("propaga erro HTTP %s sem ocultar dados por fallback", async (status) => {
    cliente.get.mockRejectedValue({ response: { status, data: { codigo: "ACESSO_NEGADO", mensagens: ["Acesso negado."] } } });
    await expect(fonte.obterPorTipoCalendario(uuid)).rejects.toMatchObject({
      response: { status, data: { mensagens: ["ACESSO_NEGADO: Acesso negado."] } },
    });
  });
  it("lança Error preservando a causa, o status HTTP e os detalhes do domínio", async () => {
    const falha = { response: { status: 400, data: {
      codigo: "BIMESTRES_INVALIDOS", mensagens: ["Datas sobrepostas."],
      detalhes: [{ codigo: "SOBREPOSICAO", mensagem: "Datas sobrepostas.", bimestre: 2, campo: "periodo_inicio" }],
    } } };
    cliente.put.mockRejectedValue(falha);
    const resultado = fonte.salvar(cadastro(true));

    await expect(resultado).rejects.toBeInstanceOf(Error);
    await expect(resultado).rejects.toMatchObject({
      message: "BIMESTRES_INVALIDOS: Datas sobrepostas.",
      cause: falha,
      campos: { segundoBimestreDataInicial: "SOBREPOSICAO: Datas sobrepostas." },
      response: { status: 400, data: { detalhes: falha.response.data.detalhes } },
    });
  });
  it.each([
    {
      dados: { mensagens: ["Primeiro erro.", "Segundo erro."], mensagem: "Mensagem geral." },
      esperadas: ["Primeiro erro.", "Segundo erro."],
    },
    {
      dados: { mensagens: [], mensagem: "Mensagem geral." },
      esperadas: ["Mensagem geral."],
    },
    {
      dados: { detalhes: [{ mensagem: "Erro do bimestre." }] },
      esperadas: ["Erro do bimestre."],
    },
    {
      dados: {},
      esperadas: ["Não foi possível concluir a operação."],
    },
  ])("preserva as mensagens exibidas pela tela: $esperadas", async ({ dados, esperadas }) => {
    cliente.get.mockRejectedValue({ response: { status: 400, data: dados } });
    await expect(fonte.obterPorTipoCalendario(uuid)).rejects.toMatchObject({
      message: esperadas.join("\n"),
      response: { data: { mensagens: esperadas } },
    });
  });
  it.each([
    { campo: "periodo_fim", campos: { segundoBimestreDataFinal: "VALIDACAO: Data inválida." } },
    {
      campo: "bimestre",
      campos: {
        segundoBimestreDataInicial: "VALIDACAO: Data inválida.",
        segundoBimestreDataFinal: "VALIDACAO: Data inválida.",
      },
    },
  ])("preserva o destaque dos campos para $campo", async ({ campo, campos }) => {
    cliente.put.mockRejectedValue({ response: { status: 400, data: {
      detalhes: [{ mensagem: "Data inválida.", bimestre: 2, campo }],
    } } });
    await expect(fonte.salvar(cadastro(true))).rejects.toMatchObject({ campos });
  });
  it("propaga cancelamento e indisponibilidade de rede", async () => {
    const falha = new Error("tokenExpirado");
    cliente.get.mockRejectedValue(falha);
    await expect(fonte.listarCalendarios()).rejects.toBe(falha);
  });
});
