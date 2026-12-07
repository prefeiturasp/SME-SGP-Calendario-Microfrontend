import { act, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { PointerEventsCheckLevel } from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AntdAppProvider } from "../../core/config/antd-app-provider";
import { ROTAS, type PermissoesTela } from "../../core/constantes";
import { criarRecusaComCodigo, type PaginaTiposFeriado } from "../../core/tipoFeriado";
import * as apiSgp from "../../core/servico/apiSgp";
import { createMockStore } from "../../mocks/mockStore";
import { codigoDoMock as codigo, reiniciarTiposFeriadoMock } from "../../mocks/tipoFeriadoMock";
import { tipoFeriadoService } from "../../services/tipoFeriadoService";
import { consultarPorNome, porNome } from "../../test/consultas";
import { tokenComPermissoes } from "../../test/token";
import TipoFeriadoLista from "./TipoFeriadoLista";

// A pipeline roda os testes bem mais devagar que a máquina local.
configure({ asyncUtilTimeout: 20000 });

vi.mock("../../services/tipoFeriadoApi", async () => ({
  tipoFeriadoApi: (await import("../../mocks/tipoFeriadoMock")).tipoFeriadoMock,
}));

// A interação por CSS é verificada nos testes de navegador.
const interagir = () => userEvent.setup({ pointerEventsCheck: PointerEventsCheckLevel.Never });

const rota = ROTAS.TIPO_FERIADO;
const todas = { podeConsultar: true, podeIncluir: true, podeAlterar: true, podeExcluir: true };

const Localizacao = () => <output aria-label="Rota atual">{useLocation().pathname}</output>;

const renderizar = (permissoes: PermissoesTela = todas) =>
  render(
    <Provider
      store={createMockStore({
        usuario: { logado: true, token: tokenComPermissoes(rota, permissoes) },
      })}
    >
      <MemoryRouter initialEntries={[rota]}>
        <AntdAppProvider>
          <TipoFeriadoLista />
        </AntdAppProvider>
        <Localizacao />
      </MemoryRouter>
    </Provider>
  );

const botao = (nome: string) => porNome<HTMLButtonElement>("button", nome);
const checkbox = (nome: string) => porNome<HTMLInputElement>("checkbox", nome);
const campoNome = () => screen.getByLabelText("Nome do tipo de feriado") as HTMLInputElement;
const aguardarLista = () => screen.findByText("Confraternização universal");
const responderDialogo = async (resposta: "Excluir" | "Cancelar") => {
  const dialogo = await screen.findByRole("dialog");
  await interagir().click(porNome("button", resposta, dialogo));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
};
const linhas = () =>
  within(screen.getByRole("table", { hidden: true })).getAllByRole("row", { hidden: true }).length - 1;

describe("listagem de tipos de feriado", () => {
  beforeEach(() => {
    reiniciarTiposFeriadoMock();
    for (const metodo of ["getSgp", "postSgp", "putSgp", "deleteSgp"] as const) {
      vi.spyOn(apiSgp, metodo).mockRejectedValue(new Error("Esta tela não pode usar a API real"));
    }
  });
  afterEach(() => {
    // Preserva o mock global de matchMedia configurado no setup.
    for (const metodo of ["getSgp", "postSgp", "putSgp", "deleteSgp"] as const) {
      vi.mocked(apiSgp[metodo]).mockRestore();
    }
    for (const metodo of ["listar", "excluir"] as const) {
      if (vi.isMockFunction(tipoFeriadoService[metodo]))
        vi.mocked(tipoFeriadoService[metodo]).mockRestore();
    }
  });

  it("apresenta a estrutura da referência e a primeira página mockada", async () => {
    renderizar();
    await aguardarLista();

    expect(screen.getByRole("heading", { name: "Lista de tipo de feriado" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Abrangência" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Tipo" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Nome do tipo de feriado" })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Nome do Feriado" })).toBeTruthy();
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(11);
    expect(screen.queryByRole("button", { name: "Filtrar" })).toBeNull();
    expect(botao("Excluir").disabled).toBe(true);
    expect(botao("Novo").disabled).toBe(false);
  });

  it("combina os filtros e permite limpar os selects sem precisar recarregar a página", async () => {
    const user = interagir();
    renderizar();
    await aguardarLista();

    await user.click(screen.getByLabelText("Abrangência"));
    await user.click(porNome("option", "Municipal"));
    await user.click(screen.getByLabelText("Tipo"));
    await user.click(porNome("option", "Fixo"));
    fireEvent.change(campoNome(), { target: { value: "SÃO PAULO" } });

    await waitFor(() => expect(linhas()).toBe(1));
    expect(screen.getByText("Aniversário de São Paulo")).toBeTruthy();
    expect(screen.queryByText("Confraternização universal")).toBeNull();

    await user.clear(campoNome());
    await user.click(botao("Limpar abrangência"));
    await user.click(botao("Limpar tipo"));
    await aguardarLista();
    expect(linhas()).toBe(10);
  });

  it("preserva a seleção entre páginas e a limpa ao mudar o filtro", async () => {
    const user = interagir();
    renderizar();
    await aguardarLista();
    await user.click(checkbox("Selecionar Confraternização universal"));
    fireEvent.click(screen.getByTitle("2"));
    await screen.findByText("Feriado de demonstração 11");
    expect(screen.queryByText("Confraternização universal")).toBeNull();
    expect(botao("Excluir").disabled).toBe(false);

    fireEvent.change(campoNome(), { target: { value: "São Paulo" } });
    await screen.findByText("Aniversário de São Paulo");
    expect(botao("Excluir").disabled).toBe(true);
    expect(checkbox("Selecionar Aniversário de São Paulo").checked).toBe(false);
  });

  it("representa seleção parcial e seleciona/desmarca somente os itens da página", async () => {
    const user = interagir();
    renderizar();
    await aguardarLista();
    await user.click(checkbox("Selecionar Confraternização universal"));
    await user.click(checkbox("Selecionar Aniversário de São Paulo"));
    expect(checkbox("Selecionar todos desta página").getAttribute("aria-checked")).toBe("mixed");
    expect(botao("Excluir").disabled).toBe(false);

    await user.click(checkbox("Selecionar todos desta página"));
    expect(checkbox("Selecionar todos desta página").checked).toBe(true);
    expect(
      within(screen.getByRole("table"))
        .getAllByRole("checkbox")
        .every((item) => (item as HTMLInputElement).checked)
    ).toBe(true);
    await user.click(checkbox("Selecionar todos desta página"));
    expect(botao("Excluir").disabled).toBe(true);
  });

  it("abre a confirmação da exclusão com o foco no Cancelar", async () => {
    const user = interagir();
    const excluir = vi.spyOn(tipoFeriadoService, "excluir");
    renderizar();
    await aguardarLista();
    await user.click(checkbox("Selecionar Aniversário de São Paulo"));

    await user.click(botao("Excluir"));
    const dialogo = await screen.findByRole("dialog");
    const cancelar = porNome("button", "Cancelar", dialogo);
    await waitFor(() => expect(document.activeElement).toBe(cancelar));
    await user.keyboard("{Enter}");

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(excluir).not.toHaveBeenCalled();
  });

  it("exclui os selecionados depois de confirmar, avisa o sucesso e recarrega", async () => {
    const user = interagir();
    const excluir = vi.spyOn(tipoFeriadoService, "excluir");
    renderizar();
    await aguardarLista();
    await user.click(checkbox("Selecionar Aniversário de São Paulo"));
    await user.click(checkbox("Selecionar Dia do trabalhador"));

    await user.click(botao("Excluir"));
    const dialogo = await screen.findByRole("dialog");
    expect(within(dialogo).getByText("Aniversário de São Paulo")).toBeTruthy();
    expect(within(dialogo).getByText("Dia do trabalhador")).toBeTruthy();
    expect(within(dialogo).getByText("Deseja realmente excluir estes feriados?")).toBeTruthy();
    await responderDialogo("Excluir");

    expect(await screen.findByText("Tipos de feriado excluídos com sucesso.")).toBeTruthy();
    expect(excluir).toHaveBeenCalledWith([codigo(2), codigo(4)]);
    await waitFor(() => expect(screen.queryByText("Aniversário de São Paulo")).toBeNull());
    expect(screen.queryByText("Dia do trabalhador")).toBeNull();
    expect(linhas()).toBe(10);
    expect(botao("Excluir").disabled).toBe(true);
    for (const metodo of ["getSgp", "postSgp", "putSgp", "deleteSgp"] as const) {
      expect(apiSgp[metodo]).not.toHaveBeenCalled();
    }
  });

  it("não exclui nada quando o usuário desiste na confirmação", async () => {
    const user = interagir();
    const excluir = vi.spyOn(tipoFeriadoService, "excluir");
    renderizar();
    await aguardarLista();
    await user.click(checkbox("Selecionar Aniversário de São Paulo"));

    await user.click(botao("Excluir"));
    expect(await screen.findByText("Deseja realmente excluir este feriado?")).toBeTruthy();
    await responderDialogo("Cancelar");

    expect(excluir).not.toHaveBeenCalled();
    expect(screen.getByText("Aniversário de São Paulo")).toBeTruthy();
    expect(checkbox("Selecionar Aniversário de São Paulo").checked).toBe(true);
  });

  it("mostra a recusa do serviço, não exclui nenhum e limpa a seleção quando o lote tem vínculo", async () => {
    const user = interagir();
    renderizar();
    await aguardarLista();
    await user.click(checkbox("Selecionar Confraternização universal"));
    await user.click(checkbox("Selecionar Aniversário de São Paulo"));

    await user.click(botao("Excluir"));
    await responderDialogo("Excluir");

    expect(await screen.findByText("Nenhum tipo de feriado foi excluído.")).toBeTruthy();
    expect(
      screen.getByText(
        "O feriado 'Confraternização universal' possui eventos vinculados e não pode ser alterado nem excluído."
      )
    ).toBeTruthy();
    expect(botao("Aniversário de São Paulo")).toBeTruthy();
    await waitFor(() =>
      expect(checkbox("Selecionar Aniversário de São Paulo").checked).toBe(false)
    );
    expect(botao("Excluir").disabled).toBe(true);
  });

  it("confere na hora de excluir se o tipo de feriado ainda existe", async () => {
    const user = interagir();
    renderizar();
    await aguardarLista();
    await user.click(checkbox("Selecionar Aniversário de São Paulo"));
    await tipoFeriadoService.excluir([codigo(2)]);

    await user.click(botao("Excluir"));
    await responderDialogo("Excluir");

    expect(await screen.findByText("O tipo de feriado informado não foi encontrado.")).toBeTruthy();
    await waitFor(() =>
      expect(consultarPorNome("button", "Aniversário de São Paulo")).toBeNull()
    );
    expect(botao("Excluir").disabled).toBe(true);
  });

  it("no lote, avisa que um selecionado sumiu, limpa a seleção e permite excluir o restante", async () => {
    const user = interagir();
    renderizar();
    await aguardarLista();
    await user.click(checkbox("Selecionar Aniversário de São Paulo"));
    await user.click(checkbox("Selecionar Dia do trabalhador"));
    await tipoFeriadoService.excluir([codigo(2)]);

    await user.click(botao("Excluir"));
    await responderDialogo("Excluir");

    expect(
      await screen.findByText("Um ou mais tipos de feriado selecionados não existem mais.")
    ).toBeTruthy();
    await waitFor(() =>
      expect(consultarPorNome("button", "Aniversário de São Paulo")).toBeNull()
    );
    expect(checkbox("Selecionar Dia do trabalhador").checked).toBe(false);
    await user.click(checkbox("Selecionar Dia do trabalhador"));
    await user.click(botao("Excluir"));
    expect(await screen.findByText("Deseja realmente excluir este feriado?")).toBeTruthy();
    await responderDialogo("Excluir");
    expect(await screen.findByText("Tipo de feriado excluído com sucesso.")).toBeTruthy();
  });

  it("volta para a última página com itens quando a exclusão esvazia a página", async () => {
    const user = interagir();
    renderizar();
    await aguardarLista();
    await user.click(screen.getByTitle("4"));
    await screen.findByText("Feriado de demonstração 31");
    await user.click(checkbox("Selecionar todos desta página"));

    await user.click(botao("Excluir"));
    await responderDialogo("Excluir");

    expect(await screen.findByText("Feriado de demonstração 21")).toBeTruthy();
    expect(screen.getByTitle("3").className).toContain("ant-pagination-item-active");
    expect(screen.queryByTitle("4")).toBeNull();
  });

  it("Novo abre o cadastro", async () => {
    renderizar();
    await aguardarLista();

    await interagir().click(botao("Novo"));

    expect(screen.getByLabelText("Rota atual").textContent).toBe(`${rota}/novo`);
  });

  it("abre a alteração pelo nome ou por qualquer célula da linha", async () => {
    const user = interagir();
    renderizar();
    await aguardarLista();

    await user.click(botao("Aniversário de São Paulo"));
    expect(screen.getByLabelText("Rota atual").textContent).toBe(`${rota}/editar/${codigo(2)}`);

    const linhaTiradentes = screen.getByText("Tiradentes").closest("tr")!;
    await user.click(within(linhaTiradentes as HTMLElement).getByText("Fixo"));
    expect(screen.getByLabelText("Rota atual").textContent).toBe(`${rota}/editar/${codigo(3)}`);
  });

  it("limita ações para um usuário de somente consulta", async () => {
    renderizar({ podeConsultar: true });
    await aguardarLista();
    expect(botao("Novo").disabled).toBe(true);
    expect(botao("Excluir").disabled).toBe(true);
    expect(consultarPorNome("button", "Confraternização universal")).toBeNull();
    await interagir().click(screen.getByText("Confraternização universal"));
    expect(screen.getByLabelText("Rota atual").textContent).toBe(rota);
  });

  it("abre a alteração pelo teclado sem selecionar a linha", async () => {
    const user = interagir();
    renderizar();
    await aguardarLista();
    const acao = botao("Confraternização universal");
    acao.focus();
    await user.keyboard("{Enter}");

    expect(screen.getByLabelText("Rota atual").textContent).toBe(`${rota}/editar/${codigo(1)}`);
    expect(checkbox("Selecionar Confraternização universal").checked).toBe(false);
    expect(botao("Excluir").disabled).toBe(true);
  });

  it("não consulta ou expõe dados quando não há permissão", async () => {
    const listar = vi.spyOn(tipoFeriadoService, "listar");
    renderizar({});
    expect(
      campoNome().hasAttribute("disabled")
    ).toBe(true);
    expect(botao("Novo").disabled).toBe(true);
    expect(listar).not.toHaveBeenCalled();
    expect(screen.queryByText("Confraternização universal")).toBeNull();
  });

  it.each([
    [401, "NOT_AUTHENTICATED", "As credenciais de autenticação não foram fornecidas."],
    [403, "PERMISSION_DENIED", "O perfil ativo não tem permissão para esta ação."],
  ])("mostra a recusa %i do backend sem exibir dados", async (status, codigoErro, mensagem) => {
    vi.spyOn(tipoFeriadoService, "listar").mockRejectedValue(
      criarRecusaComCodigo(status, codigoErro, [mensagem])
    );
    renderizar();

    expect(await screen.findByText(mensagem)).toBeTruthy();
    expect(screen.queryByText("Confraternização universal")).toBeNull();
  });

  it("distingue lista vazia de falha na consulta", async () => {
    const user = interagir();
    renderizar();
    await aguardarLista();
    fireEvent.change(campoNome(), { target: { value: "inexistente" } });
    expect(await screen.findByText("Sem dados")).toBeTruthy();

    vi.spyOn(tipoFeriadoService, "listar").mockRejectedValue(new Error("falha controlada"));
    await user.clear(campoNome());
    expect(
      await within(screen.getByRole("region", { name: "Tipos de feriado" })).findByRole("alert")
    ).toBeTruthy();
    expect(screen.queryByText("Confraternização universal")).toBeNull();
    expect(screen.queryByText("falha controlada")).toBeNull();
  });

  it("ignora uma resposta antiga que chega depois de uma consulta nova", async () => {
    let resolverAntiga!: (resposta: PaginaTiposFeriado) => void;
    vi.spyOn(tipoFeriadoService, "listar").mockImplementationOnce(
      () =>
        new Promise<PaginaTiposFeriado>((resolve) => {
          resolverAntiga = resolve;
        })
    );
    renderizar();
    fireEvent.change(campoNome(), { target: { value: "São Paulo" } });
    await screen.findByText("Aniversário de São Paulo");

    await act(async () =>
      resolverAntiga({
        total: 1,
        itens: [
          {
            id: codigo(99),
            nome: "Resposta antiga",
            descricaoAbrangencia: "Nacional",
            descricaoTipo: "Fixo",
          },
        ],
      })
    );
    expect(screen.queryByText("Resposta antiga")).toBeNull();
    expect(screen.getByText("Aniversário de São Paulo")).toBeTruthy();
  });

  it("descarta uma falha que chega depois da desmontagem", async () => {
    let rejeitar!: (erro: Error) => void;
    vi.spyOn(tipoFeriadoService, "listar").mockImplementationOnce(
      () =>
        new Promise<PaginaTiposFeriado>((_, reject) => {
          rejeitar = reject;
        })
    );
    const view = renderizar();
    view.unmount();
    await act(async () => rejeitar(new Error("falha depois da saída")));
    expect(screen.queryByText("Ocorreu um erro interno.")).toBeNull();
  });

  it("Voltar retorna ao início", async () => {
    renderizar();
    await aguardarLista();
    await interagir().click(botao("Voltar"));
    expect(screen.getByLabelText("Rota atual").textContent).toBe("/");
  });
});
