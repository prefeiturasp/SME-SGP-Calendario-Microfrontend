import { describe, expect, it, vi } from "vitest";
import type { FechamentoAbertura } from "../core/regras/fechamentoAbertura";
import {
  criarFonteApiPeriodoFechamento,
  errosCamposFechamento,
} from "./periodoFechamentoService";

const RECURSO = "/periodos/fechamentos/aberturas";
const calendario = (codigo: string, nome: string) => ({
  codigo_uuid: codigo,
  nome,
  ano_letivo: 2026,
  periodo: 1,
  descricao_periodo: "Anual",
  modalidade: "uuid-modalidade",
});
const fechamento = (): FechamentoAbertura => ({
  id: 0,
  tipoCalendarioId: "uuid-calendario",
  ehRegistroExistente: false,
  fechamentosBimestres: [
    {
      bimestre: 1,
      periodoEscolarId: 101,
      inicioDoFechamento: "2026-02-01",
      finalDoFechamento: "2026-04-30",
    },
    {
      bimestre: 2,
      periodoEscolarId: 102,
      inicioDoFechamento: "2026-05-01",
      finalDoFechamento: "2026-07-10",
    },
  ],
});

describe("periodoFechamentoService", () => {
  it("lista todas as páginas dos calendários da abrangência", async () => {
    const get = vi
      .fn()
      .mockResolvedValueOnce({
        data: {
          itens: [calendario("uuid-a", "Calendário Fundamental")],
          total_itens: 2,
        },
      })
      .mockResolvedValueOnce({
        data: {
          itens: [{ ...calendario("uuid-b", "Calendário EJA"), modalidade: null }],
          total_itens: 2,
        },
      });
    const fonte = criarFonteApiPeriodoFechamento({ get, post: vi.fn() });

    await expect(fonte.listarCalendariosAbrangencia()).resolves.toEqual([
      {
        id: "uuid-a",
        descricao: "Calendário Fundamental",
        nome: "Calendário Fundamental",
        anoLetivo: 2026,
        periodo: 1,
        descricaoPeriodo: "Anual",
        modalidade: "uuid-modalidade",
      },
      expect.objectContaining({ id: "uuid-b", modalidade: undefined }),
    ]);
    expect(get).toHaveBeenCalledTimes(2);
    [1, 2].forEach((pagina) => {
      expect(get).toHaveBeenNthCalledWith(pagina, "/abrangencia/calendarios", {
        params: { pagina_atual: pagina, tamanho_pagina: "100", nome: "" },
      });
    });
  });

  it("delega o filtro por nome à API, sem os espaços das pontas", async () => {
    const get = vi.fn().mockResolvedValue({
      data: { itens: [calendario("uuid-b", "Calendário EJA")], total_itens: 1 },
    });
    const fonte = criarFonteApiPeriodoFechamento({ get, post: vi.fn() });

    const itens = await fonte.listarCalendariosAbrangencia("  eja ");

    expect(itens.map((item) => item.id)).toEqual(["uuid-b"]);
    expect(get.mock.calls[0][1].params.nome).toBe("eja");
  });

  it("traduz o erro da API ao listar os calendários", async () => {
    const get = vi.fn().mockRejectedValue({
      response: { status: 500, data: { mensagem: "Falha na consulta." } },
    });
    const fonte = criarFonteApiPeriodoFechamento({ get, post: vi.fn() });

    await expect(fonte.listarCalendariosAbrangencia()).rejects.toThrow(
      "Falha na consulta.",
    );
  });

  it("consulta o calendário com a aplicação SGP", async () => {
    const dados = fechamento();
    const get = vi.fn().mockResolvedValue({ data: dados });
    const fonte = criarFonteApiPeriodoFechamento({ get, post: vi.fn() });

    await expect(
      fonte.obterPorTipoCalendario("uuid-calendario"),
    ).resolves.toEqual(dados);
    expect(get).toHaveBeenCalledWith(RECURSO, {
      params: { tipoCalendarioId: "uuid-calendario", aplicacao: 1 },
    });
  });

  it("envia todos os bimestres juntos e consulta o resultado salvo", async () => {
    const dados = fechamento();
    const salvo = { ...dados, id: 10, ehRegistroExistente: true };
    const get = vi.fn().mockResolvedValue({ data: salvo });
    const post = vi.fn().mockResolvedValue({ data: undefined });
    const fonte = criarFonteApiPeriodoFechamento({ get, post });

    await expect(fonte.salvar(dados)).resolves.toEqual(salvo);
    expect(post).toHaveBeenCalledWith(
      RECURSO,
      expect.objectContaining({
        tipoCalendarioId: "uuid-calendario",
        aplicacao: 1,
        fechamentosBimestres: [
          expect.objectContaining({ bimestre: 1, periodoEscolarId: 101 }),
          expect.objectContaining({ bimestre: 2, periodoEscolarId: 102 }),
        ],
      }),
    );
    expect(get.mock.invocationCallOrder[0]).toBeGreaterThan(
      post.mock.invocationCallOrder[0],
    );
  });

  it("traduz o detalhe do domínio para o campo do bimestre", async () => {
    const falha = {
      response: {
        status: 400,
        data: {
          codigo: "PERIODO_FECHAMENTO_DATAS_INVALIDAS",
          mensagens: ["A data inicial deve ser anterior à final."],
          detalhes: [
            {
              codigo: "DATA_INVALIDA",
              mensagem: "Data inicial inválida.",
              bimestre: 2,
              campo: "inicioDoFechamento",
            },
          ],
        },
      },
    };
    const fonte = criarFonteApiPeriodoFechamento({
      get: vi.fn(),
      post: vi.fn().mockRejectedValue(falha),
    });

    const erro = await fonte.salvar(fechamento()).catch((recebido) => recebido);

    expect(errosCamposFechamento(erro)).toEqual({
      bimestre2InicioDoFechamento: "DATA_INVALIDA: Data inicial inválida.",
    });
    expect(erro.response.data.mensagens).toEqual([
      "A data inicial deve ser anterior à final.",
    ]);
  });
});
