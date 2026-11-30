import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FonteTiposFeriado } from "../core/tipoFeriado";
import { codigoDoMock as codigo, reiniciarTiposFeriadoMock } from "../mocks/tipoFeriadoMock";
import { tipoFeriadoMock } from "../mocks/tipoFeriadoMock";
import { criarServicoTiposFeriado } from "./tipoFeriadoService";

const tipoFeriadoService = criarServicoTiposFeriado(tipoFeriadoMock);

type Falha = { response: { status: number; data: { mensagens: string[] } } };

const falhaDe = async (operacao: Promise<unknown>): Promise<Falha> => {
  try {
    await operacao;
  } catch (error_) {
    return error_ as Falha;
  }
  throw new Error("Era esperada uma recusa");
};

const consultaTodos = {
  nome: "",
  abrangencia: 0 as const,
  tipo: 0 as const,
  pagina: 1,
  tamanhoPagina: 100,
};
const total = async () => (await tipoFeriadoService.listar(consultaTodos)).total;
const INEXISTENTE = codigo(999);

const fonteEspia = (): FonteTiposFeriado => ({
  listar: vi.fn(),
  obter: vi.fn(),
  cadastrar: vi.fn(),
  alterar: vi.fn(),
  excluir: vi.fn().mockResolvedValue(undefined),
});

beforeEach(() => {
  reiniciarTiposFeriadoMock();
});

describe("validação da exclusão na camada de serviço", () => {
  it("recusa a lista vazia sem chegar à fonte de dados", async () => {
    const fonte = fonteEspia();

    const falha = await falhaDe(criarServicoTiposFeriado(fonte).excluir([]));

    expect(falha.response.status).toBe(400);
    expect(falha.response.data.mensagens).toEqual(["Informe ao menos um tipo de feriado."]);
    expect(fonte.excluir).not.toHaveBeenCalled();
  });

  it.each([["6"], [""], ["00000000-0000-4000-8000-00000000000g"], [6], [true], [null]])(
    "recusa o código %s, que não é um UUID",
    async (valor) => {
      const fonte = fonteEspia();

      const falha = await falhaDe(
        criarServicoTiposFeriado(fonte).excluir([codigo(6), valor] as unknown as string[])
      );

      expect(falha.response.status).toBe(400);
      expect(falha.response.data.mensagens).toEqual([
        "O código UUID do tipo de feriado é inválido.",
      ]);
      expect(fonte.excluir).not.toHaveBeenCalled();
    }
  );

  it("envia cada código uma vez só para a fonte", async () => {
    const fonte = fonteEspia();

    await criarServicoTiposFeriado(fonte).excluir([codigo(6), codigo(8), codigo(6)]);

    expect(fonte.excluir).toHaveBeenCalledWith([codigo(6), codigo(8)]);
  });
});

describe("exclusão de tipos de feriado no mock", () => {
  it("exclui logicamente: some da lista, não é mais consultado e libera o nome", async () => {
    await tipoFeriadoService.excluir([codigo(8)]);

    expect(await total()).toBe(39);
    expect((await falhaDe(tipoFeriadoService.obter(codigo(8)))).response.status).toBe(404);
    expect((await falhaDe(tipoFeriadoService.alterar(codigo(8), {
      nome: "Finados",
      abrangencia: 1,
      tipo: 1,
      dataFeriado: "1900-11-02",
      ativo: true,
    }))).response.status).toBe(404);
    const recriado = await tipoFeriadoService.cadastrar({
      nome: "Finados",
      abrangencia: 1,
      tipo: 1,
      dataFeriado: "1900-11-02",
      ativo: true,
    });
    expect(recriado.id).toBe(codigo(41));
  });

  it("exclui vários de uma vez", async () => {
    await tipoFeriadoService.excluir([codigo(6), codigo(8), codigo(9)]);

    expect(await total()).toBe(37);
  });

  it("recusa com 404 um código que não existe", async () => {
    const falha = await falhaDe(tipoFeriadoService.excluir([INEXISTENTE]));

    expect(falha.response.status).toBe(404);
    expect(falha.response.data.mensagens).toEqual([
      "O tipo de feriado informado não foi encontrado.",
    ]);
  });

  it("trata um código já excluído como inexistente", async () => {
    await tipoFeriadoService.excluir([codigo(8)]);

    const falha = await falhaDe(tipoFeriadoService.excluir([codigo(8)]));

    expect(falha.response.status).toBe(404);
  });

  it("recusa com 409 um tipo com eventos vinculados", async () => {
    const falha = await falhaDe(tipoFeriadoService.excluir([codigo(1)]));

    expect(falha.response.status).toBe(409);
    expect(falha.response.data.mensagens).toEqual([
      "O feriado 'Confraternização universal' possui eventos vinculados e não pode ser alterado nem excluído.",
    ]);
  });

  it("no lote, não exclui nenhum se algum código for recusado e informa cada motivo", async () => {
    const falha = await falhaDe(
      tipoFeriadoService.excluir([codigo(6), INEXISTENTE, codigo(3), codigo(998), codigo(8)])
    );

    expect(falha.response.status).toBe(409);
    expect(falha.response.data.mensagens).toEqual([
      "Nenhum tipo de feriado foi excluído.",
      "Um ou mais tipos de feriado selecionados não existem mais.",
      "O feriado 'Tiradentes' possui eventos vinculados e não pode ser alterado nem excluído.",
    ]);
    expect(await total()).toBe(40);
    expect((await tipoFeriadoService.obter(codigo(6))).nome).toBe("Independência");
  });

  it("volta a ter os excluídos ao reiniciar, como num novo carregamento", async () => {
    await tipoFeriadoService.excluir([codigo(6), codigo(8)]);

    reiniciarTiposFeriadoMock();

    expect(await total()).toBe(40);
  });
});
