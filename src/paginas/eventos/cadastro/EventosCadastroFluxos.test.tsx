import { configure, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  EventoLetivo,
  EventoTipoData,
  LocalOcorrencia,
  StatusEvento,
} from "../../../core/constantes";
import { createMockStore } from "../../../mocks/mockStore";
import EventosCadastro from "./EventosCadastro";

vi.mock("../../../core/config/alertas", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../core/config/alertas")>()),
  confirmar: vi.fn().mockResolvedValue(true),
  sucesso: vi.fn(),
  exibirErrosApi: vi.fn(),
}));

vi.mock("../../../services/eventoService", () => ({
  eventoService: {
    buscarDres: vi.fn(),
    buscarUes: vi.fn(),
    obterTiposEventoCadastro: vi.fn(),
    obterPorId: vi.fn(),
    salvar: vi.fn(),
    deletar: vi.fn(),
    obterTipoCalendarioPorId: vi.fn(),
    obterTiposCalendarioPorAno: vi.fn(),
    obterBimestres: vi.fn(),
    obterFeriados: vi.fn(),
  },
}));

const { eventoService } = await import("../../../services/eventoService");
const { confirmar, sucesso, exibirErrosApi } = await import("../../../core/config/alertas");
const servico = vi.mocked(eventoService);
const confirmarMock = vi.mocked(confirmar);

configure({ asyncUtilTimeout: 8000 });
vi.setConfig({ testTimeout: 30000 });

const resposta = <T,>(data: T) => Promise.resolve({ data, status: 200 as const });
const ROTA_EDICAO = "/calendario-escolar/eventos/editar/5/1";
const NOME_ORIGINAL = "Evento fictício carregado";
const SUCESSO_ALTERADO = [{ mensagem: "Evento alterado com sucesso.", sucesso: true }];

const detalhe = (extra: Record<string, unknown> = {}) => ({
  id: 5,
  nome: NOME_ORIGINAL,
  descricao: "Descrição fictícia",
  tipoCalendarioId: 1,
  tipoEventoId: 8,
  dreId: null,
  ueId: null,
  dataInicio: "2025-03-03T00:00:00",
  dataFim: null,
  letivo: 1,
  feriadoId: null,
  bimestre: [],
  status: StatusEvento.Aprovado,
  podeAlterar: true,
  podeAlterarExcluirPorPerfilAbrangencia: true,
  criadoPor: "FULANO DE TAL",
  criadoRF: "0000001",
  criadoEm: "2025-01-10T09:00:00",
  recorrenciaEventos: null,
  ...extra,
});

const SEM_PERFIL_DE_REDE = {
  possuiPerfilSme: false,
  possuiPerfilSmeOuDre: false,
  possuiPerfilDre: false,
  rf: "0000009",
};

const lojaComUsuario = (usuario: Record<string, unknown>) => {
  const base = createMockStore().getState();
  return createMockStore({ ...base, usuario: { ...base.usuario, ...usuario } });
};

const renderizar = (rota: string, usuario: Record<string, unknown> = {}) =>
  render(
    <Provider store={lojaComUsuario(usuario)}>
      <MemoryRouter initialEntries={[rota]}>
        <EventosCadastro />
      </MemoryRouter>
    </Provider>,
  );

const abrirEdicao = async (
  extra: Record<string, unknown> = {},
  usuario: Record<string, unknown> = {},
) => {
  servico.obterPorId.mockReturnValue(resposta(detalhe(extra)) as never);
  renderizar(ROTA_EDICAO, usuario);
  return screen.findByDisplayValue(NOME_ORIGINAL);
};

const editarNome = async (novo = "Nome alterado") => {
  const campo = await screen.findByDisplayValue(NOME_ORIGINAL);
  fireEvent.change(campo, { target: { value: novo } });
  await screen.findByDisplayValue(novo);
};

const clicarAlterar = () => fireEvent.click(screen.getByRole("button", { name: "Alterar" }));
const botaoExcluir = () => document.getElementById("SGP_BUTTON_EXCLUIR") as HTMLButtonElement;
const botaoVoltar = () => document.getElementById("SGP_BUTTON_VOLTAR") as HTMLButtonElement;

// A tela sincroniza o endereço real do navegador; sem zerar, um teste herda a rota do anterior.
beforeEach(() => {
  globalThis.history.replaceState(null, "", "/");
});

describe("EventosCadastro — fluxos de gravação", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    confirmarMock.mockResolvedValue(true);
    servico.obterTipoCalendarioPorId.mockReturnValue(
      resposta({ id: 1, descricao: "2025 - CALENDARIO FICTICIO DE TESTE", anoLetivo: 2025, modalidade: 1 }) as never,
    );
    servico.buscarDres.mockReturnValue(
      resposta([{ codigo: "100001", nome: "DRE FICTICIA UM" }]) as never,
    );
    servico.buscarUes.mockReturnValue(
      resposta([{ codigo: "900001", nome: "UE FICTICIA UM" }]) as never,
    );
    servico.obterTiposEventoCadastro.mockReturnValue(
      resposta({
        items: [
          {
            id: 8,
            descricao: "Tipo SME ficticio",
            localOcorrencia: LocalOcorrencia.SME,
            tipoData: EventoTipoData.Unico,
            letivo: EventoLetivo.Sim,
          },
        ],
      }) as never,
    );
  });

  it("altera o evento e mostra a mensagem do retorno", async () => {
    servico.salvar.mockReturnValue(resposta(SUCESSO_ALTERADO) as never);
    await abrirEdicao();
    await editarNome();

    clicarAlterar();

    await waitFor(() => expect(servico.salvar).toHaveBeenCalledTimes(1));
    expect(servico.salvar.mock.calls[0][0]).toBe("5");
    expect(servico.salvar.mock.calls[0][1]).toMatchObject({ nome: "Nome alterado" });
    await waitFor(() => expect(sucesso).toHaveBeenCalledWith("Evento alterado com sucesso."));
  });

  it("602: confirma a data e reenvia com DataConfirmada", async () => {
    servico.salvar
      .mockRejectedValueOnce({
        response: { status: 602, data: { mensagens: ["Esta data é fora do período escolar."] } },
      } as never)
      .mockReturnValueOnce(resposta(SUCESSO_ALTERADO) as never);
    await abrirEdicao();
    await editarNome();

    clicarAlterar();

    await waitFor(() => expect(servico.salvar).toHaveBeenCalledTimes(2));
    expect(confirmarMock).toHaveBeenCalledWith(
      "Confirmar data",
      "",
      "Esta data é fora do período escolar.",
      "Sim",
      "Não",
    );
    expect(servico.salvar.mock.calls[0][1]).not.toHaveProperty("DataConfirmada");
    expect(servico.salvar.mock.calls[1][1]).toMatchObject({ DataConfirmada: true });
    await waitFor(() => expect(sucesso).toHaveBeenCalled());
  });

  it("602: recusando a confirmação não reenvia nem mostra erro", async () => {
    servico.salvar.mockRejectedValueOnce({
      response: { status: 602, data: { mensagens: ["Esta data é fora do período escolar."] } },
    } as never);
    confirmarMock.mockResolvedValue(false);
    await abrirEdicao();
    await editarNome();

    clicarAlterar();

    await waitFor(() => expect(confirmarMock).toHaveBeenCalled());
    expect(servico.salvar).toHaveBeenCalledTimes(1);
    expect(exibirErrosApi).not.toHaveBeenCalled();
    expect(sucesso).not.toHaveBeenCalled();
  });

  it("erro de validação do backend é exibido sem confirmar data", async () => {
    const falha = { response: { status: 400, data: { mensagens: ["Calendário não encontrado."] } } };
    servico.salvar.mockRejectedValueOnce(falha as never);
    await abrirEdicao();
    await editarNome();

    clicarAlterar();

    await waitFor(() => expect(exibirErrosApi).toHaveBeenCalledWith(falha, true));
    expect(confirmarMock).not.toHaveBeenCalled();
    expect(servico.salvar).toHaveBeenCalledTimes(1);
  });

  it("erro de campo devolvido pela API aparece no campo", async () => {
    const falha = {
      response: {
        status: 400,
        data: {
          codigo: "VALIDACAO",
          mensagens: ["Nome recusado pela regra fictícia."],
          erros: [{ campo: "nome", mensagem: "Nome recusado pela regra fictícia." }],
        },
      },
    };
    servico.salvar.mockRejectedValueOnce(falha as never);
    await abrirEdicao();
    await editarNome();

    clicarAlterar();

    await waitFor(() => expect(exibirErrosApi).toHaveBeenCalledWith(falha, true));
    expect(await screen.findByText("Nome recusado pela regra fictícia.")).toBeTruthy();
  });

  it("resultado com mais de uma linha abre o retorno em vez do aviso simples", async () => {
    servico.salvar.mockReturnValue(
      resposta([
        { mensagem: "Evento alterado com sucesso.", sucesso: true },
        { mensagem: "Data fictícia recusada.", sucesso: false },
      ]) as never,
    );
    await abrirEdicao();
    await editarNome();

    clicarAlterar();

    expect(await screen.findByText(/Data fictícia recusada\./)).toBeTruthy();
    expect(sucesso).not.toHaveBeenCalled();
  });

  it("evento de série: confirmar a atualização envia AlterarARecorrenciaCompleta", async () => {
    servico.salvar.mockReturnValue(resposta(SUCESSO_ALTERADO) as never);
    await abrirEdicao({ recorrenciaEventos: { padrao: "1" } });
    await editarNome();

    clicarAlterar();

    await waitFor(() => expect(servico.salvar).toHaveBeenCalledTimes(1));
    expect(confirmarMock).toHaveBeenCalledWith(
      "Atualizar série",
      "",
      "Deseja também atualizar os eventos futuros pertencentes a mesma série que este?",
      "Atualizar",
      "Cancelar",
    );
    expect(servico.salvar.mock.calls[0][1]).toMatchObject({ AlterarARecorrenciaCompleta: true });
  });

  it("evento de série: recusar a atualização altera só este evento", async () => {
    servico.salvar.mockReturnValue(resposta(SUCESSO_ALTERADO) as never);
    confirmarMock.mockResolvedValue(false);
    await abrirEdicao({ recorrenciaEventos: { padrao: "1" } });
    await editarNome();

    clicarAlterar();

    await waitFor(() => expect(servico.salvar).toHaveBeenCalledTimes(1));
    expect(servico.salvar.mock.calls[0][1]).not.toHaveProperty("AlterarARecorrenciaCompleta");
  });

  it("evento fora de série não pergunta sobre a série", async () => {
    servico.salvar.mockReturnValue(resposta(SUCESSO_ALTERADO) as never);
    await abrirEdicao();
    await editarNome();

    clicarAlterar();

    await waitFor(() => expect(servico.salvar).toHaveBeenCalledTimes(1));
    expect(confirmarMock).not.toHaveBeenCalled();
  });
});

describe("EventosCadastro — cancelar, voltar e excluir", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    confirmarMock.mockResolvedValue(true);
    servico.obterTipoCalendarioPorId.mockReturnValue(
      resposta({ id: 1, descricao: "2025 - CALENDARIO FICTICIO DE TESTE", anoLetivo: 2025, modalidade: 1 }) as never,
    );
    servico.buscarDres.mockReturnValue(resposta([]) as never);
    servico.buscarUes.mockReturnValue(resposta([]) as never);
    servico.obterTiposEventoCadastro.mockReturnValue(
      resposta({
        items: [
          {
            id: 8,
            descricao: "Tipo SME ficticio",
            localOcorrencia: LocalOcorrencia.SME,
            tipoData: EventoTipoData.Unico,
            letivo: EventoLetivo.Sim,
          },
        ],
      }) as never,
    );
  });

  it("cancelar descarta as alterações depois da confirmação", async () => {
    await abrirEdicao();
    await editarNome();

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    await waitFor(() => expect(confirmarMock).toHaveBeenCalledWith(
      "Atenção",
      "Você não salvou as informações preenchidas.",
      "Deseja realmente cancelar as alterações?",
    ));
    expect(await screen.findByDisplayValue(NOME_ORIGINAL)).toBeTruthy();
  });

  it("cancelar sem confirmar mantém o que foi digitado", async () => {
    confirmarMock.mockResolvedValue(false);
    await abrirEdicao();
    await editarNome();

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    await waitFor(() => expect(confirmarMock).toHaveBeenCalled());
    expect(screen.getByDisplayValue("Nome alterado")).toBeTruthy();
  });

  it("voltar com alterações pergunta se quer salvar e, recusando, não grava", async () => {
    confirmarMock.mockResolvedValue(false);
    await abrirEdicao();
    await editarNome();

    fireEvent.click(botaoVoltar());

    await waitFor(() =>
      expect(confirmarMock).toHaveBeenCalledWith(
        "Atenção",
        "",
        "Suas alterações não foram salvas, deseja salvar agora?",
      ),
    );
    expect(servico.salvar).not.toHaveBeenCalled();
  });

  it("voltar com alterações e confirmação grava o evento", async () => {
    servico.salvar.mockReturnValue(resposta(SUCESSO_ALTERADO) as never);
    await abrirEdicao();
    await editarNome();

    fireEvent.click(botaoVoltar());

    await waitFor(() => expect(servico.salvar).toHaveBeenCalledTimes(1));
  });

  it("voltar sem alterações não pergunta nada", async () => {
    await abrirEdicao();

    fireEvent.click(botaoVoltar());

    expect(confirmarMock).not.toHaveBeenCalled();
  });

  it("exclui o evento depois da confirmação", async () => {
    servico.deletar.mockReturnValue(
      resposta([{ mensagem: "Eventos excluídos com sucesso.", sucesso: true }]) as never,
    );
    await abrirEdicao();

    fireEvent.click(botaoExcluir());

    await waitFor(() => expect(servico.deletar).toHaveBeenCalledWith(["5"]));
    expect(confirmarMock).toHaveBeenCalledWith(
      "Excluir evento",
      "",
      "Deseja realmente excluir este evento?",
      "Excluir",
      "Cancelar",
    );
    await waitFor(() => expect(sucesso).toHaveBeenCalledWith("Evento excluído com sucesso"));
  });

  it("recusar a confirmação não exclui", async () => {
    confirmarMock.mockResolvedValue(false);
    await abrirEdicao();

    fireEvent.click(botaoExcluir());

    await waitFor(() => expect(confirmarMock).toHaveBeenCalled());
    expect(servico.deletar).not.toHaveBeenCalled();
  });

  it("exibe o erro do backend quando a exclusão é recusada", async () => {
    const falha = {
      response: {
        status: 400,
        data: { mensagens: ["Existem comunicados vigentes vinculados para o evento ID: 5"] },
      },
    };
    servico.deletar.mockRejectedValue(falha as never);
    await abrirEdicao();

    fireEvent.click(botaoExcluir());

    await waitFor(() => expect(exibirErrosApi).toHaveBeenCalledWith(falha, true));
    expect(sucesso).not.toHaveBeenCalled();
  });
});

describe("EventosCadastro — bloqueios", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    servico.obterTipoCalendarioPorId.mockReturnValue(
      resposta({ id: 1, descricao: "2025 - CALENDARIO FICTICIO DE TESTE", anoLetivo: 2025, modalidade: 1 }) as never,
    );
    servico.buscarDres.mockReturnValue(resposta([]) as never);
    servico.buscarUes.mockReturnValue(resposta([]) as never);
    servico.obterTiposEventoCadastro.mockReturnValue(
      resposta({
        items: [
          {
            id: 8,
            descricao: "Tipo SME ficticio",
            localOcorrencia: LocalOcorrencia.SME,
            tipoData: EventoTipoData.Unico,
            letivo: EventoLetivo.Sim,
          },
        ],
      }) as never,
    );
  });

  it("evento que não pode ser alterado mantém Alterar, Cancelar e Excluir desabilitados", async () => {
    await abrirEdicao({ podeAlterar: false });

    await waitFor(() => expect(botaoExcluir().disabled).toBe(true));
    expect((screen.getByRole("button", { name: "Alterar" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Cancelar" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("perfil sem permissão sobre o evento desabilita Excluir", async () => {
    await abrirEdicao({ podeAlterarExcluirPorPerfilAbrangencia: false }, SEM_PERFIL_DE_REDE);

    await waitFor(() => expect(botaoExcluir().disabled).toBe(true));
  });

  it("perfil sem permissão sobre o evento não libera Alterar nem depois da edição", async () => {
    await abrirEdicao({ podeAlterarExcluirPorPerfilAbrangencia: false }, SEM_PERFIL_DE_REDE);
    await editarNome();

    expect((screen.getByRole("button", { name: "Alterar" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("perfil SME mantém Excluir habilitado mesmo sem a permissão por abrangência", async () => {
    await abrirEdicao({ podeAlterarExcluirPorPerfilAbrangencia: false });

    await waitFor(() => expect(botaoExcluir().disabled).toBe(false));
  });

  it("autor do evento mantém Excluir habilitado mesmo sem a permissão por abrangência", async () => {
    await abrirEdicao(
      { podeAlterarExcluirPorPerfilAbrangencia: false, criadoRF: "0000009", dreId: "100000" },
      SEM_PERFIL_DE_REDE,
    );

    await waitFor(() => expect(botaoExcluir().disabled).toBe(false));
  });

  it("evento de toda a rede só é excluído pela SME, mesmo pelo autor", async () => {
    await abrirEdicao({ criadoRF: "0000009", dreId: null }, SEM_PERFIL_DE_REDE);

    await waitFor(() => expect(botaoExcluir().disabled).toBe(true));
  });

  it("exclusão recusada mostra o motivo e fica na tela", async () => {
    servico.deletar.mockReturnValue(
      resposta([{ mensagem: "Evento fora da abrangência.", sucesso: false }]) as never,
    );
    await abrirEdicao();

    fireEvent.click(botaoExcluir());

    await waitFor(() => expect(servico.deletar).toHaveBeenCalledWith(["5"]));
    expect(sucesso).not.toHaveBeenCalled();
  });

  it("evento liberado habilita Excluir e deixa Alterar para depois da edição", async () => {
    await abrirEdicao();

    await waitFor(() => expect(botaoExcluir().disabled).toBe(false));
    expect((screen.getByRole("button", { name: "Alterar" }) as HTMLButtonElement).disabled).toBe(true);
    await editarNome();
    await waitFor(() =>
      expect((screen.getByRole("button", { name: "Alterar" }) as HTMLButtonElement).disabled).toBe(false),
    );
  });
});
