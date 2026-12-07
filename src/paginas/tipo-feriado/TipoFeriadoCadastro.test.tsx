import { act, configure, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AntdAppProvider } from "../../core/config/antd-app-provider";
import { ROTAS, type PermissoesTela } from "../../core/constantes";
import { criarRecusaComCodigo, type TipoFeriadoDetalhe } from "../../core/tipoFeriado";
import * as apiSgp from "../../core/servico/apiSgp";
import { createMockStore } from "../../mocks/mockStore";
import { codigoDoMock as codigo, reiniciarTiposFeriadoMock } from "../../mocks/tipoFeriadoMock";
import { tipoFeriadoService } from "../../services/tipoFeriadoService";
import { consultarPorNome, porNome } from "../../test/consultas";
import { tokenComPermissoes } from "../../test/token";
import TipoFeriadoCadastro from "./TipoFeriadoCadastro";

// A pipeline roda os testes bem mais devagar que a máquina local.
configure({ asyncUtilTimeout: 20000 });

vi.mock("../../services/tipoFeriadoApi", async () => ({
  tipoFeriadoApi: (await import("../../mocks/tipoFeriadoMock")).tipoFeriadoMock,
}));

const rotaLista = ROTAS.TIPO_FERIADO;
const rotaNovo = `${rotaLista}/novo`;
const rotaEditar = (numero: number) => `${rotaLista}/editar/${codigo(numero)}`;
const todas = { podeConsultar: true, podeIncluir: true, podeAlterar: true, podeExcluir: true };
const metodosApi = ["getSgp", "postSgp", "putSgp", "deleteSgp"] as const;
const metodosServico = ["listar", "obter", "cadastrar", "alterar", "excluir"] as const;

const Localizacao = () => <output aria-label="Rota atual">{useLocation().pathname}</output>;

const renderizar = (rota = rotaNovo, permissoes: PermissoesTela = todas) =>
  render(
    <Provider
      store={createMockStore({
        usuario: { logado: true, token: tokenComPermissoes(rotaLista, permissoes) },
      })}
    >
      <MemoryRouter initialEntries={[rota]}>
        <AntdAppProvider>
          <TipoFeriadoCadastro />
        </AntdAppProvider>
        <Localizacao />
      </MemoryRouter>
    </Provider>
  );

const clicar = async (elemento: Element) => {
  await act(async () => {
    fireEvent.mouseDown(elemento);
    if (elemento instanceof HTMLElement) elemento.focus();
    fireEvent.mouseUp(elemento);
    fireEvent.click(elemento);
  });
};
const botao = (nome: string) => porNome<HTMLButtonElement>("button", nome);
const nome = () => screen.getByLabelText(/^Nome do feriado/) as HTMLInputElement;
const data = () => screen.getByLabelText(/^Data do feriado/) as HTMLInputElement;
const abrangencia = () => screen.getByLabelText(/^Abrangência/);
const radio = (rotulo: string) => screen.getByLabelText(rotulo) as HTMLInputElement;
const rotaAtual = () => screen.getByLabelText("Rota atual").textContent;
const erroDoCampo = (campo: HTMLElement) =>
  campo.closest(".campo-invalido")?.querySelector(".campo-erro")?.textContent ?? null;
const erroDoNome = () => erroDoCampo(nome());

const digitarNome = (valor: string) => fireEvent.change(nome(), { target: { value: valor } });
const escolherAbrangencia = async (descricao: string) => {
  await clicar(abrangencia());
  const opcao = (await screen.findAllByText(descricao)).find((elemento) =>
    elemento.closest(".ant-select-item-option")
  );
  await clicar(opcao!);
};
const preencherData = async (valor: string) => {
  const input = data();
  await clicar(input);
  fireEvent.change(input, { target: { value: valor } });
  await act(async () => {});
  await act(async () => {
    fireEvent.keyDown(input, { key: "Enter", code: "Enter", keyCode: 13, which: 13 });
  });
  await act(async () => {
    input.blur();
  });
};
const responderDialogo = async (resposta: "Confirmar" | "Cancelar" | "Excluir") => {
  const dialogo = await screen.findByRole("dialog");
  await clicar(porNome("button", resposta, dialogo));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
};
const aguardarRota = (rota: string) =>
  waitFor(() => expect(rotaAtual()).toBe(rota));
// O DatePicker atualiza o texto um ciclo depois.
const aguardarDetalhe = async (valor: string) => {
  await waitFor(() => expect(nome().value).toBe(valor));
  await waitFor(() => expect(data().value).not.toBe(""));
};
const preencherValido = async () => {
  digitarNome("Dia da Cidade");
  await escolherAbrangencia("Municipal");
  await preencherData("12/06");
};

beforeEach(() => {
  window.history.replaceState(null, "", "/");
  reiniciarTiposFeriadoMock();
  for (const metodo of metodosApi) {
    vi.spyOn(apiSgp, metodo).mockRejectedValue(new Error("A tela deve funcionar sem backend"));
  }
});

afterEach(() => {
  for (const metodo of metodosApi) {
    expect(apiSgp[metodo]).not.toHaveBeenCalled();
    vi.mocked(apiSgp[metodo]).mockRestore();
  }
  for (const metodo of metodosServico) {
    if (vi.isMockFunction(tipoFeriadoService[metodo]))
      vi.mocked(tipoFeriadoService[metodo]).mockRestore();
  }
});

describe("cadastro de tipo de feriado", () => {
  it("abre com os valores iniciais da referência e sem auditoria", () => {
    renderizar();

    expect(screen.getByRole("heading", { name: "Cadastro de tipo de feriado" })).toBeTruthy();
    expect(nome().value).toBe("");
    expect(nome().maxLength).toBe(50);
    expect(radio("Fixo").checked).toBe(true);
    expect(radio("Ativo").checked).toBe(true);
    expect(data().placeholder).toBe("DD/MM");
    expect(botao("Cadastrar").disabled).toBe(false);
    expect(botao("Cancelar").disabled).toBe(true);
    expect(botao("Excluir").disabled).toBe(true);
    expect(screen.queryByText(/INSERIDO por/)).toBeNull();
  });

  it("não salva sem os obrigatórios, mostra o erro de cada campo e foca o primeiro", async () => {
    const cadastrar = vi.spyOn(tipoFeriadoService, "cadastrar");
    renderizar();

    await clicar(botao("Cadastrar"));

    expect(await screen.findByText("Nome obrigatório")).toBeTruthy();
    expect(screen.getByText("Abrangência obrigatória")).toBeTruthy();
    expect(screen.getByText("Data obrigatória")).toBeTruthy();
    expect(document.activeElement).toBe(nome());
    expect(cadastrar).not.toHaveBeenCalled();
  });

  it("cadastra um fixo no ano 1900, avisa o sucesso e volta para a lista", async () => {
    const cadastrar = vi.spyOn(tipoFeriadoService, "cadastrar");
    renderizar();
    await preencherValido();

    await clicar(botao("Cadastrar"));

    await aguardarRota(rotaLista);
    expect(cadastrar).toHaveBeenCalledWith({
      nome: "Dia da Cidade",
      abrangencia: 3,
      tipo: 1,
      dataFeriado: "1900-06-12",
      ativo: true,
    });
    expect(await screen.findByText("Novo tipo de feriado criado com sucesso.")).toBeTruthy();
    expect((await tipoFeriadoService.obter(codigo(41))).nome).toBe("Dia da Cidade");
  });

  it("no móvel pede a data completa e aceita a situação inativa", async () => {
    const cadastrar = vi.spyOn(tipoFeriadoService, "cadastrar");
    renderizar();
    digitarNome("Carnaval");
    await escolherAbrangencia("Nacional");
    await clicar(radio("Móvel"));
    expect(data().placeholder).toBe("DD/MM/AAAA");
    await preencherData("16/02/2027");
    await clicar(radio("Inativo"));

    await clicar(botao("Cadastrar"));

    await waitFor(() =>
      expect(cadastrar).toHaveBeenCalledWith({
        nome: "Carnaval",
        abrangencia: 1,
        tipo: 2,
        dataFeriado: "2027-02-16",
        ativo: false,
      })
    );
  });

  it("recusa 29/02 no fixo, mesmo vindo de uma data de móvel", async () => {
    const cadastrar = vi.spyOn(tipoFeriadoService, "cadastrar");
    renderizar();
    digitarNome("Dia bissexto");
    await escolherAbrangencia("Nacional");
    await clicar(radio("Móvel"));
    await preencherData("29/02/2028");
    await clicar(radio("Fixo"));
    expect(data().value).toBe("29/02");

    await clicar(botao("Cadastrar"));

    expect(await screen.findByText("Feriado fixo não pode ser em 29/02")).toBeTruthy();
    expect(cadastrar).not.toHaveBeenCalled();
  });

  it("mostra a recusa do serviço no alerta e no campo, mantém os dados e permite corrigir", async () => {
    const mensagem = "O feriado 'Tiradentes' já existe.";
    renderizar();
    await preencherValido();
    digitarNome("Tiradentes");

    await clicar(botao("Cadastrar"));

    await waitFor(() => expect(erroDoNome()).toBe(mensagem));
    expect(screen.getAllByText(mensagem).some((texto) => !texto.closest(".campo-erro"))).toBe(
      true
    );
    expect(rotaAtual()).toBe(rotaNovo);
    expect(nome().value).toBe("Tiradentes");
    digitarNome("Tiradentes municipal");
    await waitFor(() => expect(erroDoNome()).toBeNull());
    await clicar(botao("Cadastrar"));
    await aguardarRota(rotaLista);
  });

  it("marca a data quando a API recusa a data", async () => {
    const mensagem = "A data do feriado é inválida.";
    vi.spyOn(tipoFeriadoService, "cadastrar").mockRejectedValue(
      criarRecusaComCodigo(400, "TIPO_FERIADO_DATA_INVALIDA", [mensagem])
    );
    renderizar();
    await preencherValido();

    await clicar(botao("Cadastrar"));

    await waitFor(() => expect(erroDoCampo(data())).toBe(mensagem));
    expect(erroDoNome()).toBeNull();
  });

  it("recusa sem campo indicado fica só no alerta", async () => {
    const mensagem = "Tipo de feriado recusado sem campo.";
    vi.spyOn(tipoFeriadoService, "cadastrar").mockRejectedValue(
      criarRecusaComCodigo(409, "TIPO_FERIADO_BLOQUEADO_POR_EVENTOS", [mensagem])
    );
    renderizar();
    await preencherValido();

    await clicar(botao("Cadastrar"));

    expect(await screen.findByText(mensagem)).toBeTruthy();
    expect(document.querySelector(".tipo-feriado-cadastro .campo-erro")).toBeNull();
  });

  it("não envia duas vezes enquanto o cadastro está em andamento", async () => {
    const cadastrar = vi
      .spyOn(tipoFeriadoService, "cadastrar")
      .mockImplementation(() => new Promise<TipoFeriadoDetalhe>(() => undefined));
    renderizar();
    await preencherValido();

    await clicar(botao("Cadastrar"));
    await waitFor(() => expect(botao("Cadastrar").disabled).toBe(true));
    await clicar(botao("Cadastrar"));

    expect(cadastrar).toHaveBeenCalledTimes(1);
  });

  it("Voltar sem alterações vai direto para a lista", async () => {
    renderizar();

    await clicar(botao("Voltar"));

    expect(rotaAtual()).toBe(rotaLista);
  });

  it("não permite cadastrar sem a permissão de inclusão", async () => {
    const cadastrar = vi.spyOn(tipoFeriadoService, "cadastrar");
    renderizar(rotaNovo, { ...todas, podeIncluir: false });

    expect(screen.getByText("Você não tem permissão para cadastrar tipos de feriado.")).toBeTruthy();
    expect(nome().disabled).toBe(true);
    expect(radio("Móvel").disabled).toBe(true);
    expect(botao("Cadastrar").disabled).toBe(true);
    await clicar(botao("Cadastrar"));
    expect(cadastrar).not.toHaveBeenCalled();
  });
});

describe("alteração de tipo de feriado", () => {
  it("carrega o detalhe e a auditoria; Alterar só habilita depois de uma mudança", async () => {
    renderizar(rotaEditar(6));

    await aguardarDetalhe("Independência");
    expect(screen.getByRole("heading", { name: "Alteração de tipo de feriado" })).toBeTruthy();
    expect(data().value).toBe("07/09");
    expect(radio("Fixo").checked).toBe(true);
    expect(
      screen.getByText("INSERIDO por Usuário de demonstração (0000000) em 19/01/2026 às 15:55")
    ).toBeTruthy();
    expect(botao("Alterar").disabled).toBe(true);

    digitarNome("Independência do Brasil");

    expect(botao("Alterar").disabled).toBe(false);
    expect(botao("Cancelar").disabled).toBe(false);
  });

  it("altera, avisa o sucesso e volta para a lista", async () => {
    const alterar = vi.spyOn(tipoFeriadoService, "alterar");
    renderizar(rotaEditar(6));
    await aguardarDetalhe("Independência");
    digitarNome("Independência do Brasil");

    await clicar(botao("Alterar"));

    await aguardarRota(rotaLista);
    expect(alterar).toHaveBeenCalledWith(codigo(6), {
      nome: "Independência do Brasil",
      abrangencia: 1,
      tipo: 1,
      dataFeriado: "1900-09-07",
      ativo: true,
    });
    expect(await screen.findByText("Tipo de feriado alterado com sucesso.")).toBeTruthy();
  });

  it("bloqueia o tipo com eventos vinculados e informa o motivo", async () => {
    const alterar = vi.spyOn(tipoFeriadoService, "alterar");
    renderizar(rotaEditar(1));

    await aguardarDetalhe("Confraternização universal");
    expect(
      screen.getByText(
        "Este tipo de feriado possui eventos vinculados e não pode ser alterado."
      )
    ).toBeTruthy();
    expect(nome().disabled).toBe(true);
    expect(data().disabled).toBe(true);
    expect(radio("Inativo").disabled).toBe(true);
    expect(botao("Alterar").disabled).toBe(true);
    await clicar(botao("Alterar"));
    expect(alterar).not.toHaveBeenCalled();
  });

  it("Cancelar pergunta antes de descartar; desistir preserva a edição", async () => {
    renderizar(rotaEditar(6));
    await aguardarDetalhe("Independência");
    digitarNome("Outro nome");

    await clicar(botao("Cancelar"));
    await responderDialogo("Cancelar");
    expect(nome().value).toBe("Outro nome");

    await clicar(botao("Cancelar"));
    await responderDialogo("Confirmar");
    expect(nome().value).toBe("Independência");
    expect(botao("Cancelar").disabled).toBe(true);
  });

  it("Voltar com alterações oferece salvar antes de sair", async () => {
    const alterar = vi.spyOn(tipoFeriadoService, "alterar");
    renderizar(rotaEditar(6));
    await aguardarDetalhe("Independência");
    digitarNome("Independência do Brasil");

    await clicar(botao("Voltar"));
    expect(
      await screen.findByText("Suas alterações não foram salvas, deseja salvar agora?")
    ).toBeTruthy();
    await responderDialogo("Confirmar");

    await aguardarRota(rotaLista);
    expect(alterar).toHaveBeenCalledTimes(1);
  });

  it("Voltar com alterações sai sem salvar quando o usuário recusa", async () => {
    const alterar = vi.spyOn(tipoFeriadoService, "alterar");
    renderizar(rotaEditar(6));
    await aguardarDetalhe("Independência");
    digitarNome("Independência do Brasil");

    await clicar(botao("Voltar"));
    await responderDialogo("Cancelar");

    expect(rotaAtual()).toBe(rotaLista);
    expect(alterar).not.toHaveBeenCalled();
    expect((await tipoFeriadoService.obter(codigo(6))).nome).toBe("Independência");
  });

  it("avisa quando o código não existe e não mostra o formulário", async () => {
    renderizar(rotaEditar(999));

    expect((await screen.findByRole("alert")).textContent).toBe("Tipo de feriado não encontrado.");
    expect(screen.queryByLabelText(/^Nome do feriado/)).toBeNull();
    expect(consultarPorNome("button", "Alterar")).toBeNull();
  });

  it("permite tentar de novo quando a consulta falha", async () => {
    const obter = vi
      .spyOn(tipoFeriadoService, "obter")
      .mockRejectedValueOnce({ response: { status: 500 } });
    renderizar(rotaEditar(6));

    expect(
      (await screen.findByRole("alert")).textContent
    ).toContain("Não foi possível carregar o tipo de feriado.");
    await clicar(botao("Tentar novamente"));

    await aguardarDetalhe("Independência");
    expect(obter).toHaveBeenCalledTimes(2);
  });

  it.each([
    [401, "NOT_AUTHENTICATED", "As credenciais de autenticação não foram fornecidas."],
    [403, "PERMISSION_DENIED", "O perfil ativo não tem permissão para esta ação."],
  ])("mostra a recusa %i do backend sem exibir o tipo de feriado", async (status, codigoErro, mensagem) => {
    vi.spyOn(tipoFeriadoService, "obter").mockRejectedValue(
      criarRecusaComCodigo(status, codigoErro, [mensagem])
    );
    renderizar(rotaEditar(6));

    expect(await screen.findByText(mensagem)).toBeTruthy();
    expect(screen.queryByLabelText(/^Nome do feriado/)).toBeNull();
    expect(consultarPorNome("button", "Alterar")).toBeNull();
  });

  it("mostra os dados sem permitir alterar a quem só consulta", async () => {
    renderizar(rotaEditar(6), { podeConsultar: true });

    await aguardarDetalhe("Independência");
    expect(screen.getByText("Você não tem permissão para alterar tipos de feriado.")).toBeTruthy();
    expect(nome().disabled).toBe(true);
    expect(botao("Alterar").disabled).toBe(true);
  });

  it("não consulta o tipo de feriado sem a permissão de consulta", () => {
    const obter = vi.spyOn(tipoFeriadoService, "obter");
    renderizar(rotaEditar(6), { podeAlterar: true });

    expect(screen.getByText("Você não tem permissão para consultar tipos de feriado.")).toBeTruthy();
    expect(screen.queryByLabelText(/^Nome do feriado/)).toBeNull();
    expect(obter).not.toHaveBeenCalled();
  });
});

describe("exclusão de tipo de feriado no formulário", () => {
  it("exclui depois de confirmar, avisa o sucesso e volta para a lista", async () => {
    const excluir = vi.spyOn(tipoFeriadoService, "excluir");
    renderizar(rotaEditar(6));
    await aguardarDetalhe("Independência");

    await clicar(botao("Excluir"));
    expect(await screen.findByText("Deseja realmente excluir este feriado?")).toBeTruthy();
    await responderDialogo("Excluir");

    await aguardarRota(rotaLista);
    expect(excluir).toHaveBeenCalledWith([codigo(6)]);
    expect(await screen.findByText("Tipo de feriado excluído com sucesso.")).toBeTruthy();
    await expect(tipoFeriadoService.obter(codigo(6))).rejects.toMatchObject({ response: { status: 404 } });
  });

  it("mantém o registro quando o usuário desiste", async () => {
    const excluir = vi.spyOn(tipoFeriadoService, "excluir");
    renderizar(rotaEditar(6));
    await aguardarDetalhe("Independência");

    await clicar(botao("Excluir"));
    await responderDialogo("Cancelar");

    expect(excluir).not.toHaveBeenCalled();
    expect(rotaAtual()).toBe(rotaEditar(6));
  });

  it("confere na hora de excluir se o tipo de feriado ainda existe", async () => {
    renderizar(rotaEditar(6));
    await aguardarDetalhe("Independência");
    await tipoFeriadoService.excluir([codigo(6)]);

    await clicar(botao("Excluir"));
    await responderDialogo("Excluir");

    expect(await screen.findByText("O tipo de feriado informado não foi encontrado.")).toBeTruthy();
    expect(rotaAtual()).toBe(rotaEditar(6));
  });

  it("não permite excluir o tipo com eventos vinculados", async () => {
    renderizar(rotaEditar(1));
    await aguardarDetalhe("Confraternização universal");

    expect(botao("Excluir").disabled).toBe(true);
  });

  it("não permite excluir sem a permissão de exclusão", async () => {
    renderizar(rotaEditar(6), { podeConsultar: true, podeAlterar: true });
    await aguardarDetalhe("Independência");

    expect(botao("Excluir").disabled).toBe(true);
    expect(botao("Alterar").disabled).toBe(true);
    digitarNome("Outro nome");
    expect(botao("Alterar").disabled).toBe(false);
  });
});
