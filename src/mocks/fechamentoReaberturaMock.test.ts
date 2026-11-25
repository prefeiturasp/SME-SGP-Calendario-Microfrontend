import { describe, expect, it } from "vitest";
import type { CadastroReabertura } from "../core/fechamentoReabertura";
import { fechamentoReaberturaMock as fonte } from "./fechamentoReaberturaMock";

const infantil = {
  id: 1,
  descricao: "2026 - INF - CALENDÁRIO DE ATIVIDADES 2026 - ED. INFANTIL",
};

const filtro = (dreCodigo = "", ueCodigo = "", tipoCalendarioId = 1) => ({
  tipoCalendarioId,
  dreCodigo,
  ueCodigo,
});

// Sem conflito: dezembro está livre em todos os contextos.
const cadastro = (
  dados: Partial<CadastroReabertura> = {},
): CadastroReabertura => ({
  tipoCalendarioId: 1,
  dreCodigo: "",
  ueCodigo: "",
  descricao: "Nova reabertura",
  inicio: new Date(2026, 11, 1),
  fim: new Date(2026, 11, 10),
  bimestres: [4],
  ...dados,
});

const erro = (mensagem: string) => ({
  response: { data: { mensagens: [mensagem] } },
});

const conflito = (inicio: string, fim: string) =>
  erro(
    `Não é possível persistir pois já existe uma reabertura cadastrada que começa em ${inicio} e termina em ${fim}`,
  );

describe("fonte mockada de reabertura", () => {
  it("lista e pesquisa os calendários", async () => {
    expect((await fonte.listarCalendarios()).data).toHaveLength(3);
    expect(
      (await fonte.listarCalendarios("  infantil ")).data.map((item) => item.id),
    ).toEqual([1]);
    expect((await fonte.listarCalendarios("inexistente")).data).toEqual([]);
  });

  it("lista as DREs e as UEs de cada DRE", async () => {
    expect((await fonte.listarDres()).data).toHaveLength(3);
    expect((await fonte.listarUes("100001", infantil)).data).toHaveLength(2);
    expect((await fonte.listarUes("100003", infantil)).data).toHaveLength(1);
    expect((await fonte.listarUes("000000", infantil)).data).toEqual([]);
  });

  it("lista somente o contexto filtrado: rede, DRE ou UE", async () => {
    const ids = async (consulta: Record<string, unknown>) =>
      (await fonte.listar(1, 10, consulta)).data.items.map((item) => item.id);

    expect(await ids(filtro())).toEqual([1]);
    expect(await ids(filtro("100001"))).toEqual([2]);
    expect(await ids(filtro("100001", "900001"))).toEqual([3]);
    expect(await ids(filtro("", "", 3))).toEqual([4]);
    expect(await ids(filtro("", "", 2))).toEqual([]);
  });

  it("pagina a listagem sem perder o total", async () => {
    const { data } = await fonte.listar(2, 10, filtro());

    expect(data).toEqual({ items: [], totalRegistros: 1 });
  });

  it("obtém o detalhe por id e recusa id desconhecido", async () => {
    expect((await fonte.obterPorId("1")).data).toMatchObject({
      descricao: "Prorrogação de prazo do 1° semestre",
      dataInicio: "2026-07-04",
      dataFim: "2026-09-14",
      bimestres: [true, true, false, false],
    });
    await expect(fonte.obterPorId(999)).rejects.toMatchObject(
      erro("Não foi possível localizar esta Reabertura de Fechamento."),
    );
  });

  it("devolve cópias: alterar a resposta não altera o mock", async () => {
    const { data } = await fonte.obterPorId(1);
    data.descricao = "Alterada no consumidor";

    expect((await fonte.obterPorId(1)).data.descricao).toBe(
      "Prorrogação de prazo do 1° semestre",
    );
  });

  it("simula cadastro, alteração e exclusão sem persistir", async () => {
    expect(await fonte.salvar(cadastro())).toEqual({
      data: "Reabertura de Fechamento cadastrada com sucesso.",
      status: 200,
    });
    expect(
      await fonte.salvar(cadastro({ id: "1", descricao: "Alterada" })),
    ).toEqual({
      data: "Reabertura de Fechamento alterada com sucesso.",
      status: 200,
    });
    expect(await fonte.deletar([1])).toEqual({
      data: "Exclusão efetuada com sucesso.",
      status: 200,
    });

    const { data } = await fonte.listar(1, 10, filtro());
    expect(data.totalRegistros).toBe(1);
    expect(data.items[0].descricao).toBe("Prorrogação de prazo do 1° semestre");
  });

  it.each([
    ["rede", "", "", 7, "04/07/2026", "14/09/2026"],
    ["DRE", "100001", "", 9, "01/10/2026", "15/10/2026"],
    ["UE", "100001", "900001", 10, "03/11/2026", "13/11/2026"],
  ])(
    "recusa sobreposição no contexto %s",
    async (_contexto, dreCodigo, ueCodigo, mes, inicio, fim) => {
      const dados = cadastro({
        dreCodigo,
        ueCodigo,
        inicio: new Date(2026, mes, 5),
        fim: new Date(2026, mes, 28),
      });

      await expect(fonte.salvar(dados)).rejects.toMatchObject(
        conflito(inicio, fim),
      );
    },
  );

  it("aceita o mesmo período em outro contexto", async () => {
    const dados = cadastro({
      dreCodigo: "100002",
      inicio: new Date(2026, 7, 5),
      fim: new Date(2026, 7, 28),
    });

    await expect(fonte.salvar(dados)).resolves.toHaveProperty("status", 200);
  });

  it("recusa início maior que fim, calendário e ids desconhecidos", async () => {
    await expect(
      fonte.salvar(cadastro({ fim: new Date(2026, 10, 30) })),
    ).rejects.toMatchObject(
      erro("A data início não pode ser maior que a data fim."),
    );
    await expect(
      fonte.salvar(cadastro({ tipoCalendarioId: 999 })),
    ).rejects.toMatchObject(
      erro("Não foi possível localizar o Tipo de Calendário."),
    );
    await expect(fonte.salvar(cadastro({ id: 999 }))).rejects.toMatchObject(
      erro("Não foi possível localizar esta Reabertura de Fechamento."),
    );
    await expect(fonte.deletar([1, 999])).rejects.toMatchObject(
      erro("Não foi possível localizar esta Reabertura de Fechamento."),
    );
    await expect(fonte.deletar([])).rejects.toMatchObject(
      erro("Não foram localizados fechamento(s) válido(s) para exclusão."),
    );
  });
});
