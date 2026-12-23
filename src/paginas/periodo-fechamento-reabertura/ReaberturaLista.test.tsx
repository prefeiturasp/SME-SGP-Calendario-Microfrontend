import { act, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as alertas from "../../core/config/alertas";
import { ROTAS, type PermissoesTela } from "../../core/constantes";
import { createMockStore } from "../../mocks/mockStore";
import { fechamentoReaberturaService } from "../../services/fechamentoReaberturaService";
import { porNome } from "../../test/consultas";
import { tokenComPermissoes } from "../../test/token";
import ReaberturaLista from "./ReaberturaLista";

vi.mock("../../services/fechamentoReaberturaApi", async () => ({
  fechamentoReaberturaApi: (await import("../../mocks/fechamentoReaberturaMock"))
    .fechamentoReaberturaMock,
}));

vi.mock("../../core/config/alertas", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../core/config/alertas")>()),
  confirmar: vi.fn(),
  exibirErrosApi: vi.fn(),
  sucesso: vi.fn(),
}));

configure({ asyncUtilTimeout: 8000 });

const rota = ROTAS.PERIODO_FECHAMENTO_REABERTURA;
const infantil = "2026 - INF - CALENDÁRIO DE ATIVIDADES 2026 - ED. INFANTIL";
const eja = "2026 - EJA - CALENDÁRIO 2026 - 1º SEMESTRE";
const campoDre = "Diretoria Regional de Educação (DRE)";
const campoUe = "Unidade Escolar (UE)";
const dreNorte = "DRE FICTICIA NORTE";
const reaberturaRede = "Prorrogação de prazo do 1° semestre";
const reaberturaDre = "Reabertura da DRE Norte";
const reaberturaUe = "Reabertura da EMEF Norte I";
const todas = { podeConsultar: true, podeIncluir: true, podeAlterar: true, podeExcluir: true };
const falha = new Error("falha simulada");

const Localizacao = () => <output aria-label="Rota atual">{useLocation().pathname}</output>;

const renderizar = (permissoes: PermissoesTela = todas) =>
  render(
    <Provider
      store={createMockStore({
        usuario: {
          logado: true,
          possuiPerfilSme: true,
          possuiPerfilSmeOuDre: true,
          token: tokenComPermissoes(rota, permissoes),
          permissoes: { [rota]: todas },
        },
      })}
    >
      <MemoryRouter initialEntries={[rota]}>
        <ReaberturaLista />
        <Localizacao />
      </MemoryRouter>
    </Provider>,
  );

const botao = (nome: string) => porNome<HTMLButtonElement>("button", nome);
const campo = (nome: string) => screen.getByLabelText(nome) as HTMLInputElement;
const rotaAtual = () => screen.getByLabelText("Rota atual").textContent;

const selecionar = async (nome: string, opcao: string) => {
  fireEvent.mouseDown(campo(nome));
  fireEvent.click(
    await screen.findByText(opcao, { selector: ".ant-select-item-option-content" }),
  );
};

const consultarRede = async () => {
  await selecionar("Calendário", infantil);
  await screen.findByText(reaberturaRede);
};

const excluirReaberturaDaRede = async () => {
  await consultarRede();
  const linha = screen.getByText(reaberturaRede).closest("tr") as HTMLTableRowElement;
  fireEvent.click(within(linha).getByRole("checkbox"));
  fireEvent.click(botao("Excluir"));
};

const esperarErro = () =>
  waitFor(() => expect(alertas.exibirErrosApi).toHaveBeenCalledWith(falha, true));

describe("lista de reaberturas", () => {
  beforeEach(() => {
    vi.mocked(alertas.confirmar).mockReset().mockResolvedValue(true);
    vi.mocked(alertas.exibirErrosApi).mockReset();
    vi.mocked(alertas.sucesso).mockReset();
    globalThis.history.replaceState(null, "", rota);
  });

  afterEach(() => {
    for (const metodo of ["listarCalendarios", "listarDres", "listarUes", "deletar"] as const) {
      const funcao = fechamentoReaberturaService[metodo];
      if (vi.isMockFunction(funcao)) funcao.mockRestore();
    }
  });

  it("exige o calendário antes de consultar", () => {
    renderizar();

    expect(screen.getByRole("heading", { name: /Período de Fechamento \(Reabertura\)/ })).toBeTruthy();
    expect(campo(campoDre).disabled).toBe(true);
    expect(campo(campoUe).disabled).toBe(true);
    expect(botao("Excluir").disabled).toBe(true);
    expect(botao("Novo").disabled).toBe(false);
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("lista a reabertura da rede com datas e bimestres", async () => {
    renderizar();
    await consultarRede();

    expect(screen.getByText("04/07/2026")).toBeTruthy();
    expect(screen.getByText("14/09/2026")).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "4" })).toBeTruthy();
    expect(document.querySelectorAll(".bimestre-ok")).toHaveLength(2);
    expect(screen.queryByText(reaberturaDre)).toBeNull();
  });

  it("mostra dois bimestres no calendário da EJA", async () => {
    renderizar();
    await selecionar("Calendário", eja);
    await screen.findByText("Reabertura da EJA - 1º semestre");

    expect(screen.getByRole("columnheader", { name: "2" })).toBeTruthy();
    expect(screen.queryByRole("columnheader", { name: "3" })).toBeNull();
  });

  it("filtra as reaberturas da DRE e da UE", async () => {
    renderizar();
    await consultarRede();

    await selecionar(campoDre, dreNorte);
    await screen.findByText(reaberturaDre);
    expect(screen.queryByText(reaberturaRede)).toBeNull();

    await selecionar(campoUe, "EMEF FICTICIA DE TESTE NORTE I");
    await screen.findByText(reaberturaUe);
    expect(screen.queryByText(reaberturaDre)).toBeNull();
  });

  it("seleciona e bloqueia a UE quando a DRE só tem uma", async () => {
    renderizar();
    await consultarRede();
    await selecionar(campoDre, "DRE FICTICIA LESTE");

    expect(await screen.findByTitle("EMEF FICTICIA DE TESTE LESTE")).toBeTruthy();
    expect(campo(campoUe).disabled).toBe(true);
    expect(await screen.findByText("Sem dados")).toBeTruthy();
  });

  it("simula a exclusão com sucesso sem remover o registro", async () => {
    renderizar();
    await excluirReaberturaDaRede();

    await waitFor(() =>
      expect(alertas.sucesso).toHaveBeenCalledWith("Exclusão efetuada com sucesso."),
    );
    expect(alertas.confirmar).toHaveBeenCalledWith(
      "Excluir Reabertura(s)",
      "",
      "Você tem certeza que deseja excluir este(s) registro(s)?",
      "Excluir",
      "Cancelar",
    );
    await waitFor(() => expect(botao("Excluir").disabled).toBe(true));
    expect(screen.getByText(reaberturaRede)).toBeTruthy();
  });

  it("recarrega a lista quando a API exclui sem corpo", async () => {
    vi.spyOn(fechamentoReaberturaService, "deletar").mockResolvedValue({
      data: "Exclusão efetuada com sucesso.",
      status: 204,
    });
    const listar = vi.spyOn(fechamentoReaberturaService, "listar");
    renderizar();
    await excluirReaberturaDaRede();

    await waitFor(() =>
      expect(alertas.sucesso).toHaveBeenCalledWith("Exclusão efetuada com sucesso."),
    );
    await waitFor(() => expect(listar).toHaveBeenCalledTimes(2));
  });

  it("não exclui quando a confirmação é cancelada", async () => {
    const deletar = vi.spyOn(fechamentoReaberturaService, "deletar");
    vi.mocked(alertas.confirmar).mockResolvedValue(false);
    renderizar();
    await excluirReaberturaDaRede();

    await act(() => Promise.resolve());
    expect(alertas.confirmar).toHaveBeenCalledTimes(1);
    expect(deletar).not.toHaveBeenCalled();
    expect(botao("Excluir").disabled).toBe(false);
  });

  it("exibe o erro quando a exclusão falha", async () => {
    vi.spyOn(fechamentoReaberturaService, "deletar").mockRejectedValue(falha);
    renderizar();
    await excluirReaberturaDaRede();

    await esperarErro();
    expect(alertas.sucesso).not.toHaveBeenCalled();
  });

  it("exibe o erro quando a consulta de calendários falha", async () => {
    vi.spyOn(fechamentoReaberturaService, "listarCalendarios").mockRejectedValue(falha);
    renderizar();

    await esperarErro();
  });

  it("exibe o erro quando a consulta de DREs falha", async () => {
    vi.spyOn(fechamentoReaberturaService, "listarDres").mockRejectedValue(falha);
    renderizar();
    await selecionar("Calendário", infantil);

    await esperarErro();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("exibe o erro quando a consulta de UEs falha", async () => {
    vi.spyOn(fechamentoReaberturaService, "listarUes").mockRejectedValue(falha);
    renderizar();
    await consultarRede();
    await selecionar(campoDre, dreNorte);

    await esperarErro();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("abre o cadastro com o calendário selecionado", async () => {
    renderizar();
    await consultarRede();
    fireEvent.click(botao("Novo"));

    expect(rotaAtual()).toBe(`${rota}/novo/1`);
  });

  it("abre a alteração ao clicar no registro", async () => {
    renderizar();
    await consultarRede();
    fireEvent.click(screen.getByText(reaberturaRede));

    expect(rotaAtual()).toBe(`${rota}/editar/1`);
  });

  it("volta para o início", () => {
    renderizar();
    fireEvent.click(botao("Voltar"));

    expect(rotaAtual()).toBe("/");
  });

  it("bloqueia as ações no perfil somente de consulta mesmo com o menu liberando tudo", async () => {
    renderizar({ podeConsultar: true });
    await excluirReaberturaDaRede();

    expect(botao("Novo").disabled).toBe(true);
    expect(botao("Excluir").disabled).toBe(true);
    expect(alertas.confirmar).not.toHaveBeenCalled();
  });
});
