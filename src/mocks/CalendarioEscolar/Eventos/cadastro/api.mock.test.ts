import { beforeEach, describe, expect, it } from "vitest";
import { EventoLetivo, TipoEventoId } from "../../../../core/constantes";
import { apiMock, configurarLatencia, restaurarEventos } from "../lista/api.mock";
import { apiCadastroMock, configurarLatenciaCadastro } from "./api.mock";
import type { PayloadEvento } from "./tipos";

const CONSELHO_DE_CLASSE = "1";
const SUSPENSAO = "21";

const payload = (extra: Partial<PayloadEvento> = {}): PayloadEvento => ({
  tipoCalendarioId: "1",
  dreId: "",
  ueId: "",
  nome: "Evento fictício",
  tipoEventoId: CONSELHO_DE_CLASSE,
  letivo: EventoLetivo.Sim,
  descricao: "",
  dataInicio: new Date(2025, 2, 20),
  dataFim: null,
  recorrenciaEventos: null,
  tiposCalendarioParaCopiar: [],
  ...extra,
});

const recusa = (status: number, ...mensagens: string[]) => ({
  response: { status, data: { mensagens } },
});

beforeEach(() => {
  configurarLatencia(0);
  configurarLatenciaCadastro(0);
  restaurarEventos();
});

describe("apiCadastroMock.salvar — cadastro", () => {
  it("cadastra um evento válido e devolve a mensagem de sucesso", async () => {
    const resposta = await apiCadastroMock.salvar(0, payload());

    expect(resposta.status).toBe(200);
    expect(resposta.data).toEqual([
      { mensagem: "Evento cadastrado com sucesso.", sucesso: true },
    ]);
  });

  it("recusa tipo de evento inexistente", async () => {
    await expect(apiCadastroMock.salvar(0, payload({ tipoEventoId: "999" }))).rejects.toMatchObject(
      recusa(400, "O tipo do evento deve ser informado."),
    );
  });

  it("recusa calendário inexistente", async () => {
    await expect(apiCadastroMock.salvar(0, payload({ tipoCalendarioId: "99" }))).rejects.toMatchObject(
      recusa(400, "Calendário não encontrado."),
    );
  });

  it("exige bimestre na liberação do boletim", async () => {
    await expect(
      apiCadastroMock.salvar(0, payload({ tipoEventoId: String(TipoEventoId.LiberacaoBoletim) })),
    ).rejects.toMatchObject(
      recusa(
        400,
        "Ao menos um bimestre deve ser selecionado para um evento do tipo Liberação do Boletim",
      ),
    );
  });

  it("recusa bimestre já usado em outra liberação do boletim", async () => {
    const boletim = payload({
      tipoEventoId: String(TipoEventoId.LiberacaoBoletim),
      bimestre: ["1"],
    });
    await apiCadastroMock.salvar(0, boletim);

    await expect(apiCadastroMock.salvar(0, boletim)).rejects.toMatchObject(
      recusa(400, "O bimestre 1  já está cadastrado em outro evento para esse calendário"),
    );
  });

  it("lista os bimestres repetidos no plural", async () => {
    const boletim = payload({
      tipoEventoId: String(TipoEventoId.LiberacaoBoletim),
      bimestre: ["1", "2"],
    });
    await apiCadastroMock.salvar(0, boletim);

    await expect(apiCadastroMock.salvar(0, boletim)).rejects.toMatchObject(
      recusa(400, "Os bimestres 1,2  já estão cadastrados em outro evento para esse calendário"),
    );
  });

  it("recusa tipo comum fora do período escolar", async () => {
    await expect(
      apiCadastroMock.salvar(0, payload({ dataInicio: new Date(2025, 0, 10) })),
    ).rejects.toMatchObject(
      recusa(
        400,
        "O tipo de evento 'Conselho de classe' não pode ser cadastrado fora do período escolar.",
      ),
    );
  });

  it("aceita fora do período o tipo que o SGP permite (organização escolar)", async () => {
    const resposta = await apiCadastroMock.salvar(
      0,
      payload({ tipoEventoId: "8", dataInicio: new Date(2025, 0, 10) }),
    );

    expect(resposta.data[0].sucesso).toBe(true);
  });

  it("recusa evento letivo em dia de feriado", async () => {
    await expect(
      apiCadastroMock.salvar(0, payload({ dataInicio: new Date(2025, 3, 21) })),
    ).rejects.toMatchObject(
      recusa(400, "Não é possível cadastrar o evento pois há feriado na data selecionada."),
    );
  });

  it("aceita evento não letivo em dia de feriado", async () => {
    const resposta = await apiCadastroMock.salvar(
      0,
      payload({ dataInicio: new Date(2025, 3, 21), letivo: EventoLetivo.Nao }),
    );

    expect(resposta.data[0].sucesso).toBe(true);
  });

  it("recusa evento letivo em dia de suspensão de atividades", async () => {
    await apiCadastroMock.salvar(
      0,
      payload({
        tipoEventoId: SUSPENSAO,
        letivo: EventoLetivo.Nao,
        dataInicio: new Date(2025, 4, 12),
      }),
    );

    await expect(
      apiCadastroMock.salvar(0, payload({ dataInicio: new Date(2025, 4, 12) })),
    ).rejects.toMatchObject(
      recusa(
        400,
        "Não é possível cadastrar o evento pois há evento de suspensão de atividades na data informada.",
      ),
    );
  });

  it("não aceita recorrência em evento com período", async () => {
    await expect(
      apiCadastroMock.salvar(
        0,
        payload({
          dataFim: new Date(2025, 2, 25),
          recorrenciaEventos: { padrao: "1" },
        }),
      ),
    ).rejects.toMatchObject(
      recusa(400, "A recorrência somente é permitida quando o evento possui data única."),
    );
  });
});

describe("apiCadastroMock.salvar — liberação excepcional", () => {
  const excepcional = (extra: Partial<PayloadEvento> = {}) =>
    payload({
      tipoEventoId: String(TipoEventoId.LiberacaoExcepcional),
      dreId: "100001",
      ueId: "900001",
      ...extra,
    });

  it("exige a DRE", async () => {
    await expect(apiCadastroMock.salvar(0, excepcional({ dreId: "" }))).rejects.toMatchObject(
      recusa(400, "Para este tipo de evento, deve ser informado uma Dre."),
    );
  });

  it("exige a UE", async () => {
    await expect(apiCadastroMock.salvar(0, excepcional({ ueId: "" }))).rejects.toMatchObject(
      recusa(400, "Para este tipo de evento, deve ser informado uma Ue."),
    );
  });

  it("pede confirmação (602) para data fora do período escolar", async () => {
    await expect(
      apiCadastroMock.salvar(0, excepcional({ dataInicio: new Date(2025, 0, 10) })),
    ).rejects.toMatchObject(
      recusa(
        602,
        "Esta data é fora do período escolar, tem certeza que deseja manter esta data? (Sim/Não).",
      ),
    );
  });

  it("grava a data fora do período depois da confirmação", async () => {
    const resposta = await apiCadastroMock.salvar(
      0,
      excepcional({ dataInicio: new Date(2025, 0, 10), DataConfirmada: true }),
    );

    expect(resposta.data[0].sucesso).toBe(true);
  });

  it("não pede confirmação para data dentro do período", async () => {
    const resposta = await apiCadastroMock.salvar(0, excepcional());

    expect(resposta.data[0].sucesso).toBe(true);
  });
});

describe("apiCadastroMock.salvar — alteração", () => {
  it("altera um evento existente", async () => {
    const resposta = await apiCadastroMock.salvar(303, payload({ nome: "Novo nome" }));

    expect(resposta.data).toEqual([{ mensagem: "Evento alterado com sucesso.", sucesso: true }]);
    expect((await apiCadastroMock.obterPorId(303)).data?.nome).toBe("Novo nome");
  });

  it("recusa evento inexistente", async () => {
    await expect(apiCadastroMock.salvar(9999, payload())).rejects.toMatchObject(
      recusa(400, "Não foi possível obter o evento"),
    );
  });

  it("recusa evento em aprovação", async () => {
    await expect(apiCadastroMock.salvar(302, payload())).rejects.toMatchObject(
      recusa(400, "Não é possível editar um evento em aprovação"),
    );
  });

  it("recusa evento que o perfil não pode alterar", async () => {
    await expect(apiCadastroMock.salvar(316, payload())).rejects.toMatchObject(
      recusa(400, "O seu perfil de usuário não permite a alteração desse evento"),
    );
  });

  it("repassa a alteração aos eventos da série", async () => {
    const resposta = await apiCadastroMock.salvar(
      301,
      payload({ nome: "Série renomeada", AlterarARecorrenciaCompleta: true }),
    );

    expect(resposta.data.at(-1)).toEqual({
      mensagem: "1 evento(s) da série alterado(s).",
      sucesso: true,
    });
    expect((await apiCadastroMock.obterPorId(305)).data?.nome).toBe("Série renomeada");
  });

  it("não mexe na série sem o pedido", async () => {
    await apiCadastroMock.salvar(301, payload({ nome: "Só este" }));

    expect((await apiCadastroMock.obterPorId(305)).data?.nome).not.toBe("Só este");
  });
});

describe("apiCadastroMock.obterPorId — bloqueios", () => {
  it("evento em aprovação não pode ser alterado", async () => {
    expect((await apiCadastroMock.obterPorId(302)).data?.podeAlterar).toBe(false);
  });

  it("feriado é somente leitura", async () => {
    expect((await apiCadastroMock.obterPorId(104)).data?.podeAlterar).toBe(false);
  });

  it("evento comum pode ser alterado", async () => {
    expect((await apiCadastroMock.obterPorId(303)).data?.podeAlterar).toBe(true);
  });

  it("perfil sem permissão marca o evento", async () => {
    const detalhe = (await apiCadastroMock.obterPorId(316)).data;

    expect(detalhe?.podeAlterarExcluirPorPerfilAbrangencia).toBe(false);
  });

  it("evento de série traz a recorrência", async () => {
    expect((await apiCadastroMock.obterPorId(301)).data?.recorrenciaEventos).not.toBeNull();
    expect((await apiCadastroMock.obterPorId(303)).data?.recorrenciaEventos).toBeNull();
  });
});

describe("apiMock.excluir — bloqueios", () => {
  it("exclui eventos livres", async () => {
    const resposta = await apiMock.excluir([101]);

    expect(resposta.status).toBe(200);
  });

  it("recusa evento com comunicado vigente", async () => {
    await expect(apiMock.excluir([315])).rejects.toMatchObject(
      recusa(400, "Existem comunicados vigentes vinculados para o evento ID: 315"),
    );
  });

  it("recusa evento que o perfil não pode excluir, sem excluir os demais", async () => {
    await expect(apiMock.excluir([101, 316])).rejects.toMatchObject(
      recusa(400, "O seu perfil de usuário não permite a exclusão do evento ID: 316"),
    );
    expect((await apiCadastroMock.obterPorId(101)).data).not.toBeNull();
  });
});
