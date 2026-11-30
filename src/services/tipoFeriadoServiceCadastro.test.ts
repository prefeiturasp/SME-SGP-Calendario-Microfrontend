import { beforeEach, describe, expect, it } from "vitest";
import type { DadosTipoFeriado } from "../core/tipoFeriado";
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
  throw new Error("Era esperada uma recusa do mock");
};

const consultaTodos = {
  nome: "",
  abrangencia: 0 as const,
  tipo: 0 as const,
  pagina: 1,
  tamanhoPagina: 100,
};

const fixo: DadosTipoFeriado = {
  nome: "Dia da Cidade",
  abrangencia: 3,
  tipo: 1,
  dataFeriado: "2026-06-12",
  ativo: true,
};

const listarNomes = async (nome = "") =>
  (await tipoFeriadoService.listar({ ...consultaTodos, nome })).itens.map((item) => item.nome);

beforeEach(() => {
  reiniciarTiposFeriadoMock();
});

describe("consulta do tipo de feriado no mock", () => {
  it("entrega o detalhe completo usado pelo formulário", async () => {
    expect(await tipoFeriadoService.obter(codigo(6))).toEqual({
      id: codigo(6),
      nome: "Independência",
      abrangencia: 1,
      tipo: 1,
      dataFeriado: "1900-09-07",
      ativo: true,
      possuiEventos: false,
      criadoEm: "2026-01-19T15:55:00",
      criadoPor: "Usuário de demonstração",
      criadoRf: "0000000",
    });
  });

  it("informa vínculo com eventos e recusa um código inexistente com 404", async () => {
    expect((await tipoFeriadoService.obter(codigo(1))).possuiEventos).toBe(true);

    const falha = await falhaDe(tipoFeriadoService.obter(codigo(999)));
    expect(falha.response.status).toBe(404);
    expect(falha.response.data.mensagens).toEqual(["O tipo de feriado informado não foi encontrado."]);
  });

  it("devolve cópias, sem deixar a tela alterar o registro guardado", async () => {
    const detalhe = await tipoFeriadoService.obter(codigo(6));
    detalhe.nome = "Alterado só na tela";

    expect((await tipoFeriadoService.obter(codigo(6))).nome).toBe("Independência");
  });
});

describe("cadastro do tipo de feriado no mock", () => {
  it("grava o fixo no ano 1900, registra a criação e mostra o novo item na lista", async () => {
    const criado = await tipoFeriadoService.cadastrar({ ...fixo, nome: "  Dia da Cidade  " });

    expect(criado).toMatchObject({
      id: codigo(41),
      nome: "Dia da Cidade",
      dataFeriado: "1900-06-12",
      possuiEventos: false,
      criadoPor: "Usuário de demonstração",
      criadoRf: "0000000",
    });
    expect(criado.criadoEm).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
    expect(criado.alteradoEm).toBeUndefined();
    expect(await tipoFeriadoService.obter(codigo(41))).toEqual(criado);
    expect(await listarNomes("cidade")).toEqual(["Dia da Cidade"]);
  });

  it("aceita a situação inativa no cadastro, sem listar o inativo", async () => {
    const criado = await tipoFeriadoService.cadastrar({ ...fixo, ativo: false });

    expect(criado.ativo).toBe(false);
    expect(await listarNomes("cidade")).toEqual([]);
  });

  it("mantém a data completa do móvel e só recusa o nome repetido no mesmo ano", async () => {
    const outroAno = await tipoFeriadoService.cadastrar({
      ...fixo,
      nome: "feriado de demonstração 11",
      tipo: 2,
      dataFeriado: "2027-01-01",
    });
    expect(outroAno.dataFeriado).toBe("2027-01-01");

    const falha = await falhaDe(
      tipoFeriadoService.cadastrar({
        ...fixo,
        nome: "Feriado de demonstração 11",
        tipo: 2,
        dataFeriado: "2026-05-05",
      })
    );
    expect(falha.response.status).toBe(409);
    expect(falha.response.data.mensagens).toEqual([
      "O feriado 'Feriado de demonstração 11' já existe.",
    ]);
  });

  it("recusa nome repetido entre os fixos sem diferenciar caixa ou espaços", async () => {
    const falha = await falhaDe(
      tipoFeriadoService.cadastrar({ ...fixo, nome: "  TIRADENTES ", dataFeriado: "2026-04-22" })
    );

    expect(falha.response.status).toBe(409);
    expect(falha.response.data.mensagens).toEqual(["O feriado 'TIRADENTES' já existe."]);
    expect(
      (await tipoFeriadoService.cadastrar({ ...fixo, nome: "Tiradentes", tipo: 2 })).tipo
    ).toBe(2);
  });

  it.each([
    ["nome vazio", { nome: "   " }, "Informe o nome do feriado."],
    ["nome longo", { nome: "x".repeat(51) }, "O nome deve ter no máximo 50 caracteres."],
    ["abrangência", { abrangencia: 4 }, "Informe a abrangência: Nacional, Estadual ou Municipal."],
    ["tipo", { tipo: 3 }, "Informe o tipo: Fixo ou Móvel."],
    ["data", { dataFeriado: "2026-02-30" }, "Informe a data do feriado."],
    ["29/02 no fixo", { dataFeriado: "2028-02-29" }, "Feriado fixo não pode ser em 29/02, que não existe todo ano."],
    ["situação", { ativo: undefined }, "Informe a situação: ativo ou inativo."],
  ])("recusa %s com 400 e não grava nada", async (_caso, alteracao, mensagem) => {
    const antes = (await tipoFeriadoService.listar(consultaTodos)).total;

    const falha = await falhaDe(
      tipoFeriadoService.cadastrar({ ...fixo, ...alteracao } as unknown as DadosTipoFeriado)
    );

    expect(falha.response.status).toBe(400);
    expect(falha.response.data.mensagens).toEqual([mensagem]);
    expect((await tipoFeriadoService.listar(consultaTodos)).total).toBe(antes);
  });

  it("aceita 29/02 no móvel de ano bissexto", async () => {
    const criado = await tipoFeriadoService.cadastrar({
      ...fixo,
      tipo: 2,
      dataFeriado: "2028-02-29",
    });

    expect(criado.dataFeriado).toBe("2028-02-29");
  });
});

describe("alteração do tipo de feriado no mock", () => {
  it("altera os dados, preserva a criação, registra a alteração e reflete na lista", async () => {
    const alterado = await tipoFeriadoService.alterar(codigo(6), {
      nome: "Independência do Brasil",
      abrangencia: 1,
      tipo: 1,
      dataFeriado: "1900-09-07",
      ativo: true,
    });

    expect(alterado).toMatchObject({
      id: codigo(6),
      nome: "Independência do Brasil",
      criadoEm: "2026-01-19T15:55:00",
      criadoPor: "Usuário de demonstração",
      alteradoPor: "Usuário de demonstração",
      alteradoRf: "0000000",
    });
    expect(alterado.alteradoEm).toBeTruthy();
    expect(await listarNomes("independência")).toEqual(["Independência do Brasil"]);
  });

  it("permite manter o próprio nome e trocar o fixo para móvel", async () => {
    const alterado = await tipoFeriadoService.alterar(codigo(6), {
      nome: "independência",
      abrangencia: 2,
      tipo: 2,
      dataFeriado: "2026-09-08",
      ativo: true,
    });

    expect(alterado).toMatchObject({ nome: "independência", tipo: 2, dataFeriado: "2026-09-08" });
  });

  it("recusa o nome de outro fixo", async () => {
    const falha = await falhaDe(tipoFeriadoService.alterar(codigo(6), { ...fixo, nome: "Finados" }));

    expect(falha.response.status).toBe(409);
    expect(falha.response.data.mensagens).toEqual(["O feriado 'Finados' já existe."]);
  });

  it("tira da lista o inativado, que continua consultável pelo código", async () => {
    const detalhe = await tipoFeriadoService.obter(codigo(8));
    await tipoFeriadoService.alterar(codigo(8), { ...detalhe, ativo: false });

    expect(await listarNomes("finados")).toEqual([]);
    expect((await tipoFeriadoService.obter(codigo(8))).ativo).toBe(false);
  });

  it("recusa qualquer alteração de um tipo com eventos, inclusive a situação", async () => {
    const detalhe = await tipoFeriadoService.obter(codigo(1));

    const falha = await falhaDe(tipoFeriadoService.alterar(codigo(1), { ...detalhe, ativo: false }));

    expect(falha.response.status).toBe(409);
    expect(falha.response.data.mensagens).toEqual([
      "O feriado 'Confraternização universal' possui eventos vinculados e não pode ser alterado nem excluído.",
    ]);
    expect((await tipoFeriadoService.obter(codigo(1))).ativo).toBe(true);
  });

  it("recusa a alteração de um código inexistente com 404", async () => {
    const falha = await falhaDe(tipoFeriadoService.alterar(codigo(999), fixo));

    expect(falha.response.status).toBe(404);
  });

  it("valida os dados também na alteração", async () => {
    const falha = await falhaDe(tipoFeriadoService.alterar(codigo(6), { ...fixo, nome: "" }));

    expect(falha.response.status).toBe(400);
    expect((await tipoFeriadoService.obter(codigo(6))).nome).toBe("Independência");
  });

  it("volta aos dados de referência ao reiniciar, como num novo carregamento", async () => {
    await tipoFeriadoService.cadastrar(fixo);
    await tipoFeriadoService.alterar(codigo(6), { ...fixo, nome: "Outro nome" });

    reiniciarTiposFeriadoMock();

    expect((await tipoFeriadoService.listar(consultaTodos)).total).toBe(40);
    expect((await tipoFeriadoService.obter(codigo(6))).nome).toBe("Independência");
  });
});
