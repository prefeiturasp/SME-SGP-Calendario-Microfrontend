import { act, configure, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as alertas from "../../core/config/alertas";
import { ROTAS, type PermissoesTela } from "../../core/constantes";
import { createMockStore } from "../../mocks/mockStore";
import { fechamentoReaberturaService } from "../../services/fechamentoReaberturaService";
import { porNome } from "../../test/consultas";
import { tokenComPermissoes } from "../../test/token";
import ReaberturaCadastro from "./ReaberturaCadastro";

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
const campoDre = "Diretoria Regional de Educação (DRE)*";
const campoUe = "Unidade Escolar (UE)*";
const dreNorte = "DRE FICTICIA NORTE";
const ueNorte = "EMEF FICTICIA DE TESTE NORTE I";
const reaberturaRede = "Prorrogação de prazo do 1° semestre";
const reaberturaDre = "Reabertura da DRE Norte";
const reaberturaUe = "Reabertura da EMEF Norte I";
const obrigatorio = "Campo obrigatório";
const todas = { podeConsultar: true, podeIncluir: true, podeAlterar: true, podeExcluir: true };
const falha = new Error("falha simulada");
const opcaoDoSelect = ".ant-select-item-option-content";

const Localizacao = () => <output aria-label="Rota atual">{useLocation().pathname}</output>;

const renderizar = (
  caminho: string,
  { perfilSme = true, perfilDre = false, permissoes = todas as PermissoesTela } = {},
) => {
  globalThis.history.replaceState(null, "", `${rota}${caminho}`);
  render(
    <Provider
      store={createMockStore({
        usuario: {
          logado: true,
          possuiPerfilSme: perfilSme,
          possuiPerfilSmeOuDre: perfilSme || perfilDre,
          token: tokenComPermissoes(rota, permissoes),
          permissoes: { [rota]: todas },
        },
      })}
    >
      <MemoryRouter initialEntries={[`${rota}${caminho}`]}>
        <ReaberturaCadastro />
        <Localizacao />
      </MemoryRouter>
    </Provider>,
  );
};

const botao = (nome: string) => porNome<HTMLButtonElement>("button", nome);
const campo = (nome: string) => screen.getByLabelText(nome) as HTMLInputElement;
const rotaAtual = () => screen.getByLabelText("Rota atual").textContent;
const selecionado = (nome: string) =>
  campo(nome).closest(".ant-select")?.querySelector(".ant-select-selection-item")?.textContent;

const selecionar = async (nome: string, opcao: string) => {
  fireEvent.mouseDown(campo(nome));
  fireEvent.click(
    await screen.findByText(opcao, { selector: opcaoDoSelect }),
  );
};

const preencher = (nome: string, valor: string) =>
  fireEvent.change(campo(nome), { target: { value: valor } });

const preencherData = (nome: string, valor: string) => {
  fireEvent.mouseDown(campo(nome));
  preencher(nome, valor);
  fireEvent.keyDown(campo(nome), { key: "Enter", keyCode: 13 });
};

const abrirCadastroDaRede = async () => {
  renderizar("/novo/1");
  await waitFor(() => expect(campo("Calendário*").value).toBe(infantil));
  await waitFor(() => expect(selecionado(campoUe)).toBe("Todas"));
};

const abrirCadastroDaUe = async () => {
  renderizar("/novo/1", { perfilSme: false });
  await waitFor(() => expect(campo("Calendário*").value).toBe(infantil));
  await selecionar(campoDre, dreNorte);
  await waitFor(() => expect(campo(campoUe).disabled).toBe(false));
  await selecionar(campoUe, ueNorte);
};

const abrirCadastroDaDre = async () => {
  renderizar("/novo/1", { perfilSme: false, perfilDre: true });
  await waitFor(() => expect(campo("Calendário*").value).toBe(infantil));
  await selecionar(campoDre, dreNorte);
  await waitFor(() => expect(selecionado(campoUe)).toBe("Todas"));
};

const abrirAlteracao = async (
  id: number,
  descricao: string,
  opcoes?: Parameters<typeof renderizar>[1],
) => {
  renderizar(`/editar/${id}`, opcoes);
  await waitFor(() => expect(campo("Descrição*").value).toBe(descricao));
  await waitFor(() => expect(selecionado(campoUe)).toBeTruthy());
};

const preencherPeriodo = async (inicio: string, fim: string, bimestre = "Terceiro Bimestre") => {
  preencher("Descrição*", "Reabertura de teste");
  preencherData("Início*", inicio);
  preencherData("Fim*", fim);
  await selecionar("Bimestre*", bimestre);
};

const aguardarRespostas = () => act(() => Promise.resolve());

beforeEach(() => {
  vi.mocked(alertas.confirmar).mockReset().mockResolvedValue(true);
  vi.mocked(alertas.exibirErrosApi).mockReset();
  vi.mocked(alertas.sucesso).mockReset();
  vi.spyOn(fechamentoReaberturaService, "salvar");
  vi.spyOn(fechamentoReaberturaService, "deletar");
});

afterEach(() => {
  for (const funcao of Object.values(fechamentoReaberturaService)) {
    if (vi.isMockFunction(funcao)) funcao.mockRestore();
  }
});

describe("cadastro de reabertura", () => {
  it("inicia com o calendário da rota e o contexto da rede", async () => {
    await abrirCadastroDaRede();

    expect(selecionado(campoDre)).toBe("Todas");
    expect(campo(campoUe).disabled).toBe(true);
    expect(botao("Cadastrar").disabled).toBe(false);
    expect(botao("Cancelar").disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "Excluir" })).toBeNull();
  });

  it("exige os campos obrigatórios", async () => {
    await abrirCadastroDaRede();
    fireEvent.click(botao("Cadastrar"));

    await waitFor(() => expect(screen.getAllByText(obrigatorio)).toHaveLength(4));
    expect(fechamentoReaberturaService.salvar).not.toHaveBeenCalled();
  });

  it("recusa a data inicial maior que a final", async () => {
    await abrirCadastroDaRede();
    await preencherPeriodo("20/11/2026", "10/11/2026");
    fireEvent.click(botao("Cadastrar"));

    expect(await screen.findByText("Data inicial maior que final")).toBeTruthy();
    expect(fechamentoReaberturaService.salvar).not.toHaveBeenCalled();
  });

  it("simula o cadastro da rede com sucesso", async () => {
    await abrirCadastroDaRede();
    await preencherPeriodo("01/12/2026", "10/12/2026", "Todos");
    fireEvent.click(botao("Cadastrar"));

    await waitFor(() =>
      expect(alertas.sucesso).toHaveBeenCalledWith(
        "Reabertura de Fechamento cadastrada com sucesso.",
      ),
    );
    expect(fechamentoReaberturaService.salvar).toHaveBeenCalledWith({
      tipoCalendarioId: 1,
      dreCodigo: "",
      ueCodigo: "",
      descricao: "Reabertura de teste",
      inicio: new Date(2026, 11, 1),
      fim: new Date(2026, 11, 10),
      bimestres: [1, 2, 3, 4],
    });
    expect(rotaAtual()).toBe(rota);
  });

  it("conclui o cadastro quando a API responde 201", async () => {
    vi.mocked(fechamentoReaberturaService.salvar).mockResolvedValue({
      data: "Reabertura de Fechamento cadastrada com sucesso.",
      status: 201,
    });
    await abrirCadastroDaRede();
    await preencherPeriodo("01/12/2026", "10/12/2026");
    fireEvent.click(botao("Cadastrar"));

    await waitFor(() =>
      expect(alertas.sucesso).toHaveBeenCalledWith(
        "Reabertura de Fechamento cadastrada com sucesso.",
      ),
    );
    expect(rotaAtual()).toBe(rota);
  });

  it("simula o cadastro da UE com sucesso", async () => {
    await abrirCadastroDaUe();
    await preencherPeriodo("01/12/2026", "10/12/2026");
    fireEvent.click(botao("Cadastrar"));

    await waitFor(() => expect(rotaAtual()).toBe(rota));
    expect(fechamentoReaberturaService.salvar).toHaveBeenCalledWith(
      expect.objectContaining({ dreCodigo: "100001", ueCodigo: "900001", bimestres: [3] }),
    );
  });

  it.each([
    { contexto: "rede", abrir: abrirCadastroDaRede, inicio: "14/09/2026", fim: "20/09/2026" },
    { contexto: "UE", abrir: abrirCadastroDaUe, inicio: "13/11/2026", fim: "20/11/2026" },
  ])("exibe o erro de sobreposição na $contexto", async ({ abrir, inicio, fim }) => {
    await abrir();
    await preencherPeriodo(inicio, fim);
    fireEvent.click(botao("Cadastrar"));

    await waitFor(() =>
      expect(alertas.exibirErrosApi).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining("já existe uma reabertura cadastrada"),
        }),
        true,
      ),
    );
    expect(alertas.sucesso).not.toHaveBeenCalled();
    expect(rotaAtual()).toBe(`${rota}/novo/1`);
  });

  it("simula o cadastro da DRE com todas as UEs", async () => {
    await abrirCadastroDaDre();
    expect(campo(campoUe).disabled).toBe(false);
    await preencherPeriodo("01/12/2026", "10/12/2026");
    fireEvent.click(botao("Cadastrar"));

    await waitFor(() => expect(rotaAtual()).toBe(rota));
    expect(fechamentoReaberturaService.salvar).toHaveBeenCalledWith(
      expect.objectContaining({ dreCodigo: "100001", ueCodigo: "", bimestres: [3] }),
    );
  });

  it("troca todas as UEs por uma UE da DRE", async () => {
    await abrirCadastroDaDre();
    await selecionar(campoUe, ueNorte);
    await preencherPeriodo("01/12/2026", "10/12/2026");
    fireEvent.click(botao("Cadastrar"));

    await waitFor(() => expect(rotaAtual()).toBe(rota));
    expect(fechamentoReaberturaService.salvar).toHaveBeenCalledWith(
      expect.objectContaining({ dreCodigo: "100001", ueCodigo: "900001" }),
    );
  });

  it("não oferece todas as UEs fora dos perfis SME e DRE", async () => {
    renderizar("/novo/1", { perfilSme: false });
    await waitFor(() => expect(campo("Calendário*").value).toBe(infantil));
    await selecionar(campoDre, dreNorte);
    await waitFor(() => expect(campo(campoUe).disabled).toBe(false));
    fireEvent.mouseDown(campo(campoUe));

    await screen.findByText(ueNorte, { selector: opcaoDoSelect });
    expect(screen.queryByText("Todas", { selector: opcaoDoSelect })).toBeNull();
    expect(selecionado(campoUe)).toBeUndefined();
  });

  it.each([
    { perfil: "UE", perfilDre: false },
    { perfil: "DRE", perfilDre: true },
  ])("seleciona e bloqueia a UE quando a DRE só tem uma no perfil $perfil", async ({ perfilDre }) => {
    renderizar("/novo/1", { perfilSme: false, perfilDre });
    await waitFor(() => expect(campo("Calendário*").value).toBe(infantil));
    await selecionar(campoDre, "DRE FICTICIA LESTE");

    await waitFor(() => expect(selecionado(campoUe)).toBe("EMEF FICTICIA DE TESTE LESTE"));
    expect(campo(campoUe).disabled).toBe(true);
  });

  it("mantém a DRE escolhida no perfil SME e carrega as UEs", async () => {
    await abrirCadastroDaRede();
    await selecionar(campoDre, dreNorte);

    await waitFor(() => expect(campo(campoUe).disabled).toBe(false));
    await selecionar(campoUe, ueNorte);
    expect(selecionado(campoDre)).toBe(dreNorte);
    expect(selecionado(campoUe)).toBe(ueNorte);
    expect(document.querySelector(".ant-spin-spinning")).toBeNull();
  });

  it("encerra o carregamento das UEs ao voltar para todas as DREs", async () => {
    vi.spyOn(fechamentoReaberturaService, "listarUes").mockReturnValue(new Promise(vi.fn()));
    await abrirCadastroDaRede();
    await selecionar(campoDre, dreNorte);
    await waitFor(() => expect(document.querySelector(".ant-spin-spinning")).toBeTruthy());
    await selecionar(campoDre, "Todas");

    await waitFor(() => expect(selecionado(campoUe)).toBe("Todas"));
    await waitFor(() => expect(document.querySelector(".ant-spin-spinning")).toBeNull());
  });

  it("seleciona e bloqueia a DRE quando só existe uma", async () => {
    vi.spyOn(fechamentoReaberturaService, "listarDres").mockResolvedValue({
      data: [{ codigo: "100001", nome: dreNorte }],
      status: 200,
    });
    renderizar("/novo/1", { perfilSme: false });

    await waitFor(() => expect(selecionado(campoDre)).toBe(dreNorte));
    expect(campo(campoDre).disabled).toBe(true);
  });

  it("mostra dois bimestres ao escolher o calendário da EJA", async () => {
    renderizar("/novo/");
    await selecionar("Calendário*", eja);
    fireEvent.mouseDown(campo("Bimestre*"));

    expect(
      await screen.findByText("Segundo Bimestre", { selector: ".ant-select-item-option-content" }),
    ).toBeTruthy();
    expect(screen.queryByText("Terceiro Bimestre")).toBeNull();
  });

  it("restaura os campos ao confirmar o cancelamento", async () => {
    await abrirCadastroDaRede();
    preencher("Descrição*", "Texto que será descartado");
    fireEvent.click(botao("Cancelar"));

    await waitFor(() => expect(campo("Descrição*").value).toBe(""));
    expect(alertas.confirmar).toHaveBeenCalledWith(
      "Atenção",
      "Você não salvou as informações preenchidas.",
      "Deseja realmente cancelar as alterações?",
    );
    expect(campo("Calendário*").value).toBe(infantil);
    expect(botao("Cancelar").disabled).toBe(true);
  });

  it("mantém os campos ao desistir do cancelamento", async () => {
    vi.mocked(alertas.confirmar).mockResolvedValue(false);
    await abrirCadastroDaRede();
    preencher("Descrição*", "Texto mantido");
    fireEvent.click(botao("Cancelar"));

    await aguardarRespostas();
    expect(campo("Descrição*").value).toBe("Texto mantido");
    expect(botao("Cancelar").disabled).toBe(false);
  });

  it("volta sem perguntar quando nada foi alterado", async () => {
    await abrirCadastroDaRede();
    fireEvent.click(botao("Voltar"));

    expect(rotaAtual()).toBe(rota);
    expect(alertas.confirmar).not.toHaveBeenCalled();
  });

  it("volta sem salvar quando a pessoa descarta as alterações", async () => {
    vi.mocked(alertas.confirmar).mockResolvedValue(false);
    await abrirCadastroDaRede();
    preencher("Descrição*", "Texto descartado");
    fireEvent.click(botao("Voltar"));

    await waitFor(() => expect(rotaAtual()).toBe(rota));
    expect(fechamentoReaberturaService.salvar).not.toHaveBeenCalled();
  });

  it("valida antes de salvar ao voltar", async () => {
    await abrirCadastroDaRede();
    preencher("Descrição*", "Cadastro incompleto");
    fireEvent.click(botao("Voltar"));

    await waitFor(() => expect(screen.getAllByText(obrigatorio)).toHaveLength(3));
    expect(rotaAtual()).toBe(`${rota}/novo/1`);
  });

  it.each(["listarCalendarios", "listarDres"] as const)(
    "exibe o erro quando %s falha",
    async (metodo) => {
      vi.spyOn(fechamentoReaberturaService, metodo).mockRejectedValue(falha);
      renderizar("/novo/1");

      await waitFor(() => expect(alertas.exibirErrosApi).toHaveBeenCalledWith(falha, true));
    },
  );

  it("exibe o erro quando a consulta de UEs falha", async () => {
    vi.spyOn(fechamentoReaberturaService, "listarUes").mockRejectedValue(falha);
    renderizar("/novo/1", { perfilSme: false });
    await waitFor(() => expect(campo("Calendário*").value).toBe(infantil));
    await selecionar(campoDre, dreNorte);

    await waitFor(() => expect(alertas.exibirErrosApi).toHaveBeenCalledWith(falha, true));
    expect(selecionado(campoUe)).toBeUndefined();
  });
});

describe("alteração de reabertura", () => {
  it("carrega a reabertura da rede com a auditoria", async () => {
    await abrirAlteracao(1, reaberturaRede);

    expect(campo("Calendário*").value).toBe(infantil);
    expect(campo("Calendário*").disabled).toBe(true);
    expect(selecionado(campoDre)).toBe("Todas");
    expect(campo("Início*").value).toBe("04/07/2026");
    expect(campo("Fim*").value).toBe("14/09/2026");
    expect(screen.getByTitle("Primeiro Bimestre")).toBeTruthy();
    expect(screen.getByTitle("Segundo Bimestre")).toBeTruthy();
    expect(screen.getByText(/^INSERIDO por Usuário de demonstração/)).toBeTruthy();
    expect(screen.getByText(/^ALTERADO por Usuário de demonstração/)).toBeTruthy();
    expect(botao("Alterar").disabled).toBe(true);
  });

  it("carrega a DRE e a UE da reabertura", async () => {
    await abrirAlteracao(3, reaberturaUe);

    await waitFor(() => expect(selecionado(campoDre)).toBe(dreNorte));
    await waitFor(() => expect(selecionado(campoUe)).toBe(ueNorte));
  });

  it.each([
    { perfil: "SME", opcoes: {} },
    { perfil: "UE", opcoes: { perfilSme: false } },
  ])("carrega a reabertura da DRE com todas as UEs no perfil $perfil", async ({ opcoes }) => {
    await abrirAlteracao(2, reaberturaDre, opcoes);

    await waitFor(() => expect(selecionado(campoDre)).toBe(dreNorte));
    await waitFor(() => expect(selecionado(campoUe)).toBe("Todas"));
  });

  it("mantém todas as UEs da reabertura da DRE que só tem uma UE", async () => {
    vi.spyOn(fechamentoReaberturaService, "listarUes").mockResolvedValue({
      data: [{ codigo: "900001", nome: ueNorte }],
      status: 200,
    });
    await abrirAlteracao(2, reaberturaDre);
    await waitFor(() => expect(selecionado(campoUe)).toBe("Todas"));
    preencher("Descrição*", "Descrição alterada");
    fireEvent.click(botao("Alterar"));

    await waitFor(() =>
      expect(fechamentoReaberturaService.salvar).toHaveBeenCalledWith(
        expect.objectContaining({ id: "2", dreCodigo: "100001", ueCodigo: "" }),
      ),
    );
  });

  it("não oferece todas as UEs ao trocar a DRE fora dos perfis SME e DRE", async () => {
    await abrirAlteracao(2, reaberturaDre, { perfilSme: false });
    await waitFor(() => expect(selecionado(campoUe)).toBe("Todas"));
    await selecionar(campoDre, "DRE FICTICIA SUL");
    await waitFor(() => expect(selecionado(campoUe)).toBeUndefined());
    fireEvent.mouseDown(campo(campoUe));

    await screen.findByText("EMEF FICTICIA DE TESTE SUL I", { selector: opcaoDoSelect });
    expect(screen.queryByText("Todas", { selector: opcaoDoSelect })).toBeNull();
  });

  it("simula a alteração sem conflitar com o próprio registro", async () => {
    await abrirAlteracao(1, reaberturaRede);
    preencher("Descrição*", "Descrição alterada");
    fireEvent.click(botao("Alterar"));

    await waitFor(() =>
      expect(alertas.sucesso).toHaveBeenCalledWith(
        "Reabertura de Fechamento alterada com sucesso.",
      ),
    );
    expect(fechamentoReaberturaService.salvar).toHaveBeenCalledWith(
      expect.objectContaining({ id: "1", descricao: "Descrição alterada", bimestres: [1, 2] }),
    );
    expect(rotaAtual()).toBe(rota);
  });

  it("salva ao voltar quando a pessoa confirma", async () => {
    await abrirAlteracao(1, reaberturaRede);
    preencher("Descrição*", "Descrição alterada");
    fireEvent.click(botao("Voltar"));

    await waitFor(() => expect(alertas.sucesso).toHaveBeenCalledTimes(1));
    expect(rotaAtual()).toBe(rota);
  });

  it("simula a exclusão com sucesso", async () => {
    await abrirAlteracao(1, reaberturaRede);
    fireEvent.click(botao("Excluir"));

    await waitFor(() =>
      expect(alertas.sucesso).toHaveBeenCalledWith("Exclusão efetuada com sucesso."),
    );
    expect(alertas.confirmar).toHaveBeenCalledWith(
      "Excluir Reabertura",
      "",
      "Deseja realmente excluir esta reabertura?",
      "Excluir",
      "Cancelar",
    );
    expect(fechamentoReaberturaService.deletar).toHaveBeenCalledWith(["1"]);
    expect(rotaAtual()).toBe(rota);
  });

  it("conclui a exclusão quando a API responde sem corpo", async () => {
    vi.mocked(fechamentoReaberturaService.deletar).mockResolvedValue({
      data: "Exclusão efetuada com sucesso.",
      status: 204,
    });
    await abrirAlteracao(1, reaberturaRede);
    fireEvent.click(botao("Excluir"));

    await waitFor(() =>
      expect(alertas.sucesso).toHaveBeenCalledWith("Exclusão efetuada com sucesso."),
    );
    expect(rotaAtual()).toBe(rota);
  });

  it("não exclui quando a confirmação é cancelada", async () => {
    vi.mocked(alertas.confirmar).mockResolvedValue(false);
    await abrirAlteracao(1, reaberturaRede);
    fireEvent.click(botao("Excluir"));

    await aguardarRespostas();
    expect(alertas.confirmar).toHaveBeenCalledTimes(1);
    expect(fechamentoReaberturaService.deletar).not.toHaveBeenCalled();
  });

  it("exibe o erro quando a exclusão falha", async () => {
    vi.mocked(fechamentoReaberturaService.deletar).mockRejectedValue(falha);
    await abrirAlteracao(1, reaberturaRede);
    fireEvent.click(botao("Excluir"));

    await waitFor(() => expect(alertas.exibirErrosApi).toHaveBeenCalledWith(falha, true));
    expect(rotaAtual()).toBe(`${rota}/editar/1`);
  });

  it("mostra o carregamento e busca a reabertura sem esperar os calendários", async () => {
    vi.spyOn(fechamentoReaberturaService, "listarCalendarios").mockReturnValue(
      new Promise(() => {}),
    );
    const obterPorId = vi.spyOn(fechamentoReaberturaService, "obterPorId");
    renderizar("/editar/1");

    expect(document.querySelector(".ant-spin-spinning")).toBeTruthy();
    await waitFor(() => expect(obterPorId).toHaveBeenCalledWith("1"));
    await waitFor(() => expect(campo("Descrição*").value).toBe(reaberturaRede));
  });

  it("exibe o erro quando a reabertura não existe", async () => {
    renderizar("/editar/999");

    await waitFor(() =>
      expect(alertas.exibirErrosApi).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "Não foi possível localizar esta Reabertura de Fechamento.",
        }),
        true,
      ),
    );
    await waitFor(() => expect(document.querySelector(".ant-spin-spinning")).toBeNull());
  });

  it("mostra quem aprovou a reabertura", async () => {
    const { data } = await fechamentoReaberturaService.obterPorId(1);
    vi.spyOn(fechamentoReaberturaService, "obterPorId").mockResolvedValue({
      data: { ...data, aprovadoPor: "Pessoa de teste", aprovadoEm: "2026-06-01T10:00:00Z" },
      status: 200,
    });
    await abrirAlteracao(1, reaberturaRede);

    expect(screen.getByText(/^Aprovado por Pessoa de teste em 01\/06\/2026/)).toBeTruthy();
  });

  it("bloqueia os campos e as ações no perfil somente de consulta mesmo com o menu liberando tudo", async () => {
    renderizar("/editar/1", { permissoes: { podeConsultar: true } });
    await waitFor(() => expect(campo("Descrição*").value).toBe(reaberturaRede));

    expect(campo("Descrição*").disabled).toBe(true);
    expect(campo("Início*").disabled).toBe(true);
    expect(botao("Alterar").disabled).toBe(true);
    expect(botao("Excluir").disabled).toBe(true);
  });
});
