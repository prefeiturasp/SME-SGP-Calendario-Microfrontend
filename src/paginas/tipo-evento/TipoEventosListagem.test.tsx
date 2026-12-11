import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ROTAS, type PermissoesTela } from "~/core/constantes";
import { createMockStore } from "~/mocks/mockStore";

const mocks = vi.hoisted(() => ({
  confirmar: vi.fn(),
  sucesso: vi.fn(),
  exibirErrosApi: vi.fn(),
  listar: vi.fn(),
  excluir: vi.fn(),
  erro: vi.fn(),
  selecionarItems: undefined as undefined | ((itens: unknown[]) => void),
  verificaSomenteConsulta: vi.fn(),
}));

vi.mock("~/core/config/alertas", () => ({
  confirmar: mocks.confirmar,
  sucesso: mocks.sucesso,
  exibirErrosApi: mocks.exibirErrosApi,
  erro: mocks.erro,
}));

vi.mock("~/core/sessao", () => ({ verificaSomenteConsulta: mocks.verificaSomenteConsulta }));

vi.mock("~/services/tipoEventoService", () => ({ tipoEventoService: { listar: mocks.listar, excluir: mocks.excluir } }));

vi.mock("~/componentes/tipo-eventos/ListaPaginada", async (importarOriginal) => {
  const original = await importarOriginal<typeof import("~/componentes/tipo-eventos/ListaPaginada")>();
  return {
    ListaPaginada: (props: Parameters<typeof original.ListaPaginada>[0]) => {
      mocks.selecionarItems = props.selecionarItems;
      return <original.ListaPaginada {...props} />;
    },
  };
});

vi.mock("~/componentes/ui/SelectCampo", () => ({
  SelectCampo: ({
    id,
    lista,
    value,
    onChange,
  }: {
    id: string;
    lista: { valor: number; descricao: string }[];
    value: string;
    onChange: (valor: string) => void;
  }) => (
    <select data-testid={id} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="" />
      {lista.map((item) => (
        <option key={item.valor} value={item.valor}>
          {item.descricao}
        </option>
      ))}
    </select>
  ),
}));

import { TipoEventosListagem } from "./TipoEventosListagem";

const itens = [
  { codigo_uuid: 1, descricao: "Reunião", letivo: 1, local_ocorrencia: 1 },
  { codigo_uuid: 2, descricao: "Prova", letivo: 2, local_ocorrencia: 3 },
  { codigo_uuid: 3, descricao: "Feriado", letivo: 3, local_ocorrencia: 5 },
  { codigo_uuid: 4, descricao: "Sem cadastro", letivo: 9, local_ocorrencia: 9 },
];

const ultimaBusca = () => mocks.listar.mock.lastCall?.[0];

const permissoesCompletas: PermissoesTela = {
  podeConsultar: true,
  podeIncluir: true,
  podeAlterar: true,
  podeExcluir: true,
};

const LocalizacaoAtual = () => <output data-testid="local">{useLocation().pathname}</output>;

const renderizar = (permissoes: PermissoesTela = permissoesCompletas) => {
  const store = createMockStore({
    usuario: { logado: true, permissoes: { [ROTAS.TIPO_EVENTOS]: permissoes } },
    navegacao: { rotaAtiva: ROTAS.TIPO_EVENTOS },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[ROTAS.TIPO_EVENTOS]}>
        <TipoEventosListagem />
        <LocalizacaoAtual />
      </MemoryRouter>
    </Provider>,
  );
};

const botao = (id: string) => document.getElementById(id) as HTMLButtonElement;
const linhaDe = (texto: string) => screen.getByText(texto).closest("tr") as HTMLElement;
const checkboxDe = (texto: string) => linhaDe(texto).querySelector("input[type=checkbox]") as HTMLElement;
const celulas = (texto: string) =>
  [...linhaDe(texto).querySelectorAll("td:not(.ant-table-selection-column)")].map((c) => c.textContent);

const renderizarCarregado = async (permissoes?: PermissoesTela) => {
  const tela = renderizar(permissoes);
  await screen.findByText("Reunião");
  return tela;
};

const selecionarEExcluir = async (...nomes: string[]) => {
  nomes.forEach((nome) => fireEvent.click(checkboxDe(nome)));
  await waitFor(() => expect(botao("SGP_BUTTON_EXCLUIR").disabled).toBe(false));
  fireEvent.click(botao("SGP_BUTTON_EXCLUIR"));
};

describe("TipoEventosListagem", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.confirmar.mockResolvedValue(true);
    mocks.excluir.mockResolvedValue({ status: 204 });
    mocks.listar.mockResolvedValue({ status: 200, data: { itens, total_itens: itens.length } });
  });

  it("exibe o título, as colunas e as descrições traduzidas, com '-' para códigos desconhecidos", async () => {
    await renderizarCarregado();

    expect(screen.getByRole("heading", { name: "Tipo de eventos" })).toBeTruthy();
    expect(screen.getByText("Tipo de Evento")).toBeTruthy();
    expect(screen.getByText("Local de ocorrência", { selector: "th" })).toBeTruthy();
    expect(celulas("Reunião")).toEqual(["Reunião", "UE", "Sim"]);
    expect(celulas("Prova")).toEqual(["Prova", "SME", "Não"]);
    expect(celulas("Feriado")).toEqual(["Feriado", "Todos", "Opcional"]);
    expect(celulas("Sem cadastro")).toEqual(["Sem cadastro", "-", "-"]);
  });

  it("verifica o modo somente consulta com as permissões da tela", async () => {
    await renderizarCarregado();

    expect(mocks.verificaSomenteConsulta).toHaveBeenCalledWith(permissoesCompletas);
  });

  it("navega para um novo cadastro", async () => {
    await renderizarCarregado();

    fireEvent.click(botao("SGP_BUTTON_NOVO"));

    expect(screen.getByTestId("local").textContent).toBe(`${ROTAS.TIPO_EVENTOS}/novo`);
  });

  it("navega para o início ao voltar", async () => {
    await renderizarCarregado();

    fireEvent.click(botao("SGP_BUTTON_VOLTAR"));

    expect(screen.getByTestId("local").textContent).toBe("/");
  });

  it("navega para a edição usando o código do item clicado", async () => {
    await renderizarCarregado();

    fireEvent.click(screen.getByText("Prova"));

    expect(screen.getByTestId("local").textContent).toBe(`${ROTAS.TIPO_EVENTOS}/editar/2`);
  });

  it("sem permissões de inclusão, alteração e exclusão, desabilita ações e não navega", async () => {
    await renderizarCarregado({ podeConsultar: true });
    fireEvent.click(checkboxDe("Reunião"));

    expect(botao("SGP_BUTTON_NOVO").disabled).toBe(true);
    expect(botao("SGP_BUTTON_EXCLUIR").disabled).toBe(true);
    fireEvent.click(screen.getByText("Prova"));
    expect(screen.getByTestId("local").textContent).toBe(ROTAS.TIPO_EVENTOS);
  });

  it("mantém a exclusão desabilitada até selecionar um item", async () => {
    await renderizarCarregado();
    expect(botao("SGP_BUTTON_EXCLUIR").disabled).toBe(true);

    fireEvent.click(checkboxDe("Reunião"));

    await waitFor(() => expect(botao("SGP_BUTTON_EXCLUIR").disabled).toBe(false));
  });

  it("após confirmar a exclusão, avisa o sucesso, recarrega a lista e limpa a seleção", async () => {
    await renderizarCarregado();

    mocks.listar.mockClear();

    await selecionarEExcluir("Reunião", "Prova");

    await waitFor(() =>
      expect(mocks.sucesso).toHaveBeenCalledWith("Tipos de evento deletados com sucesso!"),
    );
    expect(mocks.confirmar.mock.calls[0].slice(0, 5)).toEqual([
      "Atenção",
      "Reunião, Prova",
      "Você tem certeza que deseja excluir estes itens?",
      "Excluir",
      "Cancelar",
    ]);
    await waitFor(() => expect(mocks.listar).toHaveBeenCalledTimes(1));
    expect(mocks.excluir).toHaveBeenCalledWith({ codigos_uuid: [1, 2] });
    await waitFor(() => expect(botao("SGP_BUTTON_EXCLUIR").disabled).toBe(true));
  });

  it("não exclui nem recarrega quando a confirmação é cancelada", async () => {
    mocks.confirmar.mockResolvedValue(false);
    await renderizarCarregado();
    mocks.listar.mockClear();

    await selecionarEExcluir("Reunião");

    await waitFor(() => expect(mocks.confirmar).toHaveBeenCalled());
    expect(mocks.excluir).not.toHaveBeenCalled();
    expect(mocks.sucesso).not.toHaveBeenCalled();
    expect(mocks.listar).not.toHaveBeenCalled();
  });

  it("exibe o erro da API quando a exclusão falha, sem recarregar", async () => {
    const falha = new Error("falhou");
    mocks.excluir.mockRejectedValue(falha);
    await renderizarCarregado();
    mocks.listar.mockClear();

    await selecionarEExcluir("Reunião");

    await waitFor(() => expect(mocks.exibirErrosApi).toHaveBeenCalledWith(falha));
    expect(mocks.sucesso).not.toHaveBeenCalled();
    expect(mocks.listar).not.toHaveBeenCalled();
  });

  it("recusa a exclusão se a seleção incluir um tipo com eventos", async () => {
    await renderizarCarregado();
    act(() =>
      mocks.selecionarItems?.([
        { codigo_uuid: "1", descricao: "Reunião", possui_eventos: false },
        { codigo_uuid: "2", descricao: "Prova", possui_eventos: true },
      ]),
    );

    fireEvent.click(botao("SGP_BUTTON_EXCLUIR"));

    expect(mocks.erro).toHaveBeenCalledWith(
      "Não é possível excluir tipos de evento que estão associados a eventos.",
    );
    expect(mocks.confirmar).not.toHaveBeenCalled();
    expect(mocks.excluir).not.toHaveBeenCalled();
  });

  it("lista os nomes selecionados no conteúdo da confirmação", async () => {
    mocks.confirmar.mockResolvedValue(false);
    await renderizarCarregado();

    await selecionarEExcluir("Reunião", "Prova");

    await waitFor(() => expect(mocks.confirmar).toHaveBeenCalled());
    const conteudo = render(<>{mocks.confirmar.mock.calls[0][5]}</>);
    expect([...conteudo.container.querySelectorAll("li")].map((li) => li.textContent)).toEqual([
      "Reunião",
      "Prova",
    ]);
  });

  it("combina os filtros de local, letivo e descrição na mesma busca", async () => {
    await renderizarCarregado();

    fireEvent.change(screen.getByTestId("select-local-ocorrencia"), { target: { value: "3" } });
    fireEvent.change(screen.getByTestId("select-letivo"), { target: { value: "2" } });
    fireEvent.change(screen.getByPlaceholderText("Buscar por descrição..."), {
      target: { value: "prova" },
    });

    await waitFor(
      () =>
        expect(ultimaBusca()).toMatchObject({ local_ocorrencia: 3, letivo: 2, descricao: "prova" }),
      { timeout: 4000 },
    );
  });

  it.each([
    ["select-local-ocorrencia", "local_ocorrencia"],
    ["select-letivo", "letivo"],
  ])("filtra e limpa o filtro pelo campo %s", async (campo, parametro) => {
    await renderizarCarregado();

    fireEvent.change(screen.getByTestId(campo), { target: { value: "3" } });
    await waitFor(() => expect(ultimaBusca()[parametro]).toBe(3));
    await waitFor(() => expect(document.querySelector(".ant-spin-spinning")).toBeNull());

    fireEvent.change(screen.getByTestId(campo), { target: { value: "" } });
    await waitFor(() => expect(ultimaBusca()[parametro]).toBeFalsy());
  });

  it("busca por descrição uma única vez, após o debounce da digitação", async () => {
    await renderizarCarregado();
    const campo = screen.getByPlaceholderText("Buscar por descrição...");
    mocks.listar.mockClear();

    fireEvent.change(campo, { target: { value: "pr" } });
    fireEvent.change(campo, { target: { value: "prov" } });
    expect(mocks.listar).not.toHaveBeenCalled();

    await waitFor(() => expect(ultimaBusca()?.descricao).toBe("prov"), { timeout: 4000 });
    expect(mocks.listar).toHaveBeenCalledTimes(1);
  });

  it("não refaz a busca quando a descrição volta ao valor anterior antes do debounce terminar", async () => {
    await renderizarCarregado();
    const campo = screen.getByPlaceholderText("Buscar por descrição...");
    mocks.listar.mockClear();

    fireEvent.change(campo, { target: { value: "pr" } });
    fireEvent.change(campo, { target: { value: "" } });
    await act(() => new Promise((resolve) => setTimeout(resolve, 700)));

    expect(mocks.listar).not.toHaveBeenCalled();
  });
});
