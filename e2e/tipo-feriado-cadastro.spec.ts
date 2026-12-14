// Os cenários gravam na API nova (VITE_CALENDARIO_API). O browser manda o token da sessão.
import { loadEnv } from "vite";
import { expect, test, type APIRequestContext, type Page, type Request, type Response } from "@playwright/test";

const lista = "/calendario-escolar/tipo-feriado";
const baseCalendario = (loadEnv("development", process.cwd(), "VITE_").VITE_CALENDARIO_API || "").replace(
  /\/$/,
  ""
);
const api = baseCalendario ? `${baseCalendario}/calendarios/tipos-feriado` : "";
const CODIGO_INEXISTENTE = "00000000-0000-4000-8000-000000000000";
const sufixo = Date.now().toString().slice(-6);
const criados: string[] = [];
let backendDisponivel = false;

type DadosApi = { nome: string; abrangencia?: number; tipo?: number; data_feriado?: string; ativo?: boolean };

const nome = (page: Page) => page.getByRole("textbox", { name: /^Nome do feriado/ });
const data = (page: Page) => page.getByRole("textbox", { name: /^Data do feriado/ });
const botao = (page: Page, texto: string) => page.getByRole("button", { name: texto, exact: true });
const dialogo = (page: Page) => page.getByRole("dialog");
const chamada = (metodo: string) => (requisicao: Request) =>
  requisicao.method() === metodo && requisicao.url().includes(api);
const resposta = (metodo: string) => (alvo: Response) => chamada(metodo)(alvo.request());
const chamadaDoLote = (requisicao: Request) =>
  requisicao.method() === "DELETE" && requisicao.url().includes(`${api}/excluir`);
const respostaDoLote = (alvo: Response) => chamadaDoLote(alvo.request());

const print = async (page: Page, arquivo: string, outputPath: (nome: string) => string) => {
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll(".ant-modal-wrap")).every((janela) => {
      if (getComputedStyle(janela).display === "none") return true;
      const modal = janela.querySelector(".ant-modal") as HTMLElement | null;
      return (
        !!modal &&
        getComputedStyle(modal).opacity === "1" &&
        !/zoom-(appear|enter|leave)/.test(modal.className)
      );
    })
  );
  const temModal = (await page.locator(".ant-modal-wrap:visible").count()) > 0;
  await page.screenshot({
    path: outputPath(`${arquivo}.png`),
    fullPage: true,
    animations: temModal ? "allow" : "disabled",
  });
};

const criarPelaApi = async (request: APIRequestContext, dados: DadosApi) => {
  const criado = await request.post(api, {
    data: { abrangencia: 3, tipo: 2, data_feriado: "2027-03-01", ativo: true, ...dados },
  });
  expect(criado.status(), await criado.text()).toBe(201);
  const { codigo_uuid: codigo } = (await criado.json()) as { codigo_uuid: string };
  criados.push(codigo);
  return codigo;
};
const statusNaApi = async (request: APIRequestContext, codigo: string) =>
  (await request.get(`${api}/${codigo}`)).status();
const acharFeriadoComEventos = async (request: APIRequestContext) => {
  const pagina = (await (await request.get(`${api}?tamanho_pagina=100`)).json()) as {
    itens: { codigo_uuid: string; nome: string }[];
  };
  for (const item of pagina.itens) {
    const detalhe = (await (await request.get(`${api}/${item.codigo_uuid}`)).json()) as {
      possui_eventos: boolean;
    };
    if (detalhe.possui_eventos) return { id: item.codigo_uuid, nome: item.nome };
  }
  return null;
};

const escolherAbrangencia = async (page: Page, descricao: string) => {
  await page.getByRole("combobox", { name: /^Abrangência/ }).click();
  await page.locator(".ant-select-item-option").filter({ hasText: descricao }).click();
};
const preencherData = async (page: Page, valor: string) => {
  await data(page).click();
  await data(page).fill(valor);
  await data(page).press("Enter");
  await data(page).press("Tab");
};
const filtrarLista = async (page: Page, texto: string) => {
  await page.getByRole("textbox", { name: "Nome do tipo de feriado" }).fill(texto);
  await expect(page.getByRole("region", { name: "Tipos de feriado" })).toHaveAttribute(
    "aria-busy",
    "false"
  );
};
const selecionarTodos = (page: Page) =>
  page.getByRole("checkbox", { name: "Selecionar todos desta página" }).check();

test.beforeAll(async ({ request }) => {
  backendDisponivel = !!api && (await request.get(`${api}?tamanho_pagina=1`)).ok();
});

test.beforeEach(async ({ page }) => {
  test.skip(
    !backendDisponivel,
    "Defina VITE_CALENDARIO_API com a base da API nova e deixe esse backend no ar."
  );
  await page.route(/\/api(?:\/|$)/, (route) => route.abort());
});

test.afterAll(async ({ request }) => {
  for (const codigo of criados) await request.delete(`${api}/${codigo}`);
});

test("lista os tipos de feriado vindos do backend", async ({ page, request }, testInfo) => {
  const nomeFeriado = `Lista e2e ${sufixo}`;
  await criarPelaApi(request, { nome: nomeFeriado });
  const listagem = page.waitForResponse(resposta("GET"));
  await page.goto(lista);
  expect((await listagem).status()).toBe(200);

  await filtrarLista(page, nomeFeriado);
  await expect(page.getByRole("row", { name: `${nomeFeriado} Municipal Móvel` })).toBeVisible();
  await print(page, "01-lista-backend", (arquivo) => testInfo.outputPath(arquivo));
});

test("cadastra um fixo pela lista, e o backend grava o ano 1900", async ({ page }, testInfo) => {
  const caminho = (arquivo: string) => testInfo.outputPath(arquivo);
  const nomeFeriado = `Fixo e2e ${sufixo}`;
  await page.goto(lista);
  await botao(page, "Novo").click();
  await expect(page).toHaveURL(`${lista}/novo`);
  await expect(page.getByRole("radio", { name: "Fixo", exact: true })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Ativo", exact: true })).toBeChecked();

  await botao(page, "Cadastrar").click();
  await expect(page.getByText("Nome obrigatório")).toBeVisible();
  await expect(page.getByText("Abrangência obrigatória")).toBeVisible();
  await expect(page.getByText("Data obrigatória")).toBeVisible();
  await expect(nome(page)).toBeFocused();
  await print(page, "02-cadastro-obrigatorios", caminho);

  await nome(page).fill(nomeFeriado);
  await escolherAbrangencia(page, "Municipal");
  await preencherData(page, "12/06");
  await print(page, "03-cadastro-preenchido", caminho);
  const envio = page.waitForResponse(resposta("POST"));
  await botao(page, "Cadastrar").click();

  const criado = await envio;
  expect(criado.request().postDataJSON()).toEqual({
    nome: nomeFeriado,
    abrangencia: 3,
    tipo: 1,
    data_feriado: "1900-06-12",
    ativo: true,
  });
  expect(criado.status()).toBe(201);
  criados.push(((await criado.json()) as { codigo_uuid: string }).codigo_uuid);
  await expect(page.getByText("Novo tipo de feriado criado com sucesso.")).toBeVisible();
  await expect(page).toHaveURL(lista);
  await filtrarLista(page, nomeFeriado);
  await expect(page.getByRole("row", { name: `${nomeFeriado} Municipal Fixo` })).toBeVisible();
  await print(page, "04-lista-com-cadastrado", caminho);
});

test("cadastra um móvel inativo, que fica fora da lista", async ({ page, request }) => {
  const nomeFeriado = `Movel inativo e2e ${sufixo}`;
  await page.goto(`${lista}/novo`);
  await nome(page).fill(nomeFeriado);
  await escolherAbrangencia(page, "Nacional");
  await page.getByRole("radio", { name: "Móvel", exact: true }).check();
  await expect(data(page)).toHaveAttribute("placeholder", "DD/MM/AAAA");
  await preencherData(page, "16/02/2027");
  await page.getByRole("radio", { name: "Inativo", exact: true }).check();
  const envio = page.waitForResponse(resposta("POST"));
  await botao(page, "Cadastrar").click();

  const criado = await envio;
  expect(criado.request().postDataJSON()).toMatchObject({ tipo: 2, data_feriado: "2027-02-16", ativo: false });
  const { codigo_uuid: id } = (await criado.json()) as { codigo_uuid: string };
  criados.push(id);
  await expect(page.getByText("Novo tipo de feriado criado com sucesso.")).toBeVisible();
  await filtrarLista(page, nomeFeriado);
  await expect(page.getByText("Sem dados")).toBeVisible();
  expect(await statusNaApi(request, id)).toBe(200);
});

test("mostra a recusa do backend para nome repetido", async ({ page, request }, testInfo) => {
  const nomeFeriado = `Repetido e2e ${sufixo}`;
  await criarPelaApi(request, { nome: nomeFeriado, tipo: 1, data_feriado: "1900-08-01" });
  await page.goto(`${lista}/novo`);
  await nome(page).fill(nomeFeriado.toLowerCase());
  await escolherAbrangencia(page, "Nacional");
  await preencherData(page, "02/08");
  const envio = page.waitForResponse(resposta("POST"));
  await botao(page, "Cadastrar").click();

  expect((await envio).status()).toBe(409);
  const mensagem = `O feriado '${nomeFeriado.toLowerCase()}' já existe.`;
  await expect(page.locator(".ant-notification").getByText(mensagem)).toBeVisible();
  await expect(page.locator(".tipo-feriado-campo-nome .campo-erro")).toHaveText(mensagem);
  await expect(page).toHaveURL(`${lista}/novo`);
  await print(page, "05-cadastro-nome-repetido", (arquivo) => testInfo.outputPath(arquivo));
});

test("altera pela lista e mostra a auditoria do backend", async ({ page, request }, testInfo) => {
  const caminho = (arquivo: string) => testInfo.outputPath(arquivo);
  const nomeFeriado = `Alterar e2e ${sufixo}`;
  const id = await criarPelaApi(request, { nome: nomeFeriado, data_feriado: "2027-03-10" });
  await page.goto(lista);
  await filtrarLista(page, nomeFeriado);
  await page.getByRole("button", { name: nomeFeriado, exact: true }).click();
  await expect(page).toHaveURL(`${lista}/editar/${id}`);
  await expect(nome(page)).toHaveValue(nomeFeriado);
  await expect(data(page)).toHaveValue("10/03/2027");
  await expect(page.getByText(/INSERIDO por .+ em/)).toBeVisible();
  await expect(botao(page, "Alterar")).toBeDisabled();
  await print(page, "06-alteracao-carregada", caminho);

  await nome(page).fill(`${nomeFeriado} alterado`);
  const envio = page.waitForResponse(resposta("PUT"));
  await botao(page, "Alterar").click();
  expect((await envio).status()).toBe(200);
  await expect(page.getByText("Tipo de feriado alterado com sucesso.")).toBeVisible();
  await filtrarLista(page, `${nomeFeriado} alterado`);
  await page.getByRole("button", { name: `${nomeFeriado} alterado` }).click();
  await expect(page.getByText(/ALTERADO por .+ em/)).toBeVisible();
  await print(page, "07-alteracao-auditoria", caminho);
});

test("bloqueia um tipo com eventos vinculados", async ({ page, request }, testInfo) => {
  const vinculado = await acharFeriadoComEventos(request);
  test.skip(!vinculado, "Nenhum tipo de feriado com eventos no banco usado.");
  await page.goto(`${lista}/editar/${vinculado!.id}`);

  await expect(
    page.getByText("Este tipo de feriado possui eventos vinculados e não pode ser alterado.")
  ).toBeVisible();
  await expect(nome(page)).toBeDisabled();
  await expect(data(page)).toBeDisabled();
  await expect(botao(page, "Alterar")).toBeDisabled();
  await expect(botao(page, "Excluir")).toBeDisabled();
  await print(page, "08-alteracao-vinculado", (arquivo) => testInfo.outputPath(arquivo));
});

test("Cancelar e Voltar confirmam antes de descartar", async ({ page, request }, testInfo) => {
  const caminho = (arquivo: string) => testInfo.outputPath(arquivo);
  const nomeFeriado = `Cancelar e2e ${sufixo}`;
  const id = await criarPelaApi(request, { nome: nomeFeriado });
  await page.goto(`${lista}/editar/${id}`);
  await expect(nome(page)).toHaveValue(nomeFeriado);
  await nome(page).fill("Nome provisório");

  await botao(page, "Cancelar").click();
  await expect(dialogo(page)).toContainText("Deseja realmente cancelar as alterações?");
  await print(page, "09-cancelar-confirmacao", caminho);
  await dialogo(page).getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(nome(page)).toHaveValue(nomeFeriado);

  await nome(page).fill("Nome provisório");
  await page.getByRole("button", { name: "Voltar" }).click();
  await expect(dialogo(page)).toContainText("Suas alterações não foram salvas, deseja salvar agora?");
  await print(page, "10-voltar-confirmacao", caminho);
  await dialogo(page).getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(page).toHaveURL(lista);
  const salvo = (await (await request.get(`${api}/${id}`)).json()) as { nome: string };
  expect(salvo.nome).toBe(nomeFeriado);
});

test("avisa o 404 do backend para um código inexistente", async ({ page }, testInfo) => {
  const consulta = page.waitForResponse(resposta("GET"));
  await page.goto(`${lista}/editar/${CODIGO_INEXISTENTE}`);
  expect((await consulta).status()).toBe(404);

  await expect(page.getByRole("alert")).toHaveText("Tipo de feriado não encontrado.");
  await expect(nome(page)).toHaveCount(0);
  await print(page, "11-alteracao-inexistente", (arquivo) => testInfo.outputPath(arquivo));
});

test("exclui um pela lista com DELETE", async ({ page, request }, testInfo) => {
  const nomeFeriado = `Excluir um e2e ${sufixo}`;
  const id = await criarPelaApi(request, { nome: nomeFeriado });
  await page.goto(lista);
  await filtrarLista(page, nomeFeriado);
  await page.getByRole("checkbox", { name: `Selecionar ${nomeFeriado}` }).check();

  await page.locator("#SGP_BUTTON_EXCLUIR").click();
  await expect(dialogo(page)).toContainText(nomeFeriado);
  await expect(dialogo(page)).toContainText("Deseja realmente excluir este feriado?");
  await print(page, "12-exclusao-confirmacao", (arquivo) => testInfo.outputPath(arquivo));
  const envio = page.waitForResponse(resposta("DELETE"));
  await dialogo(page).getByRole("button", { name: "Excluir", exact: true }).click();

  expect((await envio).status()).toBe(204);
  await expect(page.getByText("Tipo de feriado excluído com sucesso.")).toBeVisible();
  expect(await statusNaApi(request, id)).toBe(404);
});

test("exclui vários com o DELETE de lote", async ({ page, request }, testInfo) => {
  const prefixo = `Lote ok e2e ${sufixo}`;
  const ids = [
    await criarPelaApi(request, { nome: `${prefixo} A` }),
    await criarPelaApi(request, { nome: `${prefixo} B` }),
  ];
  await page.goto(lista);
  await filtrarLista(page, prefixo);
  await selecionarTodos(page);

  await page.locator("#SGP_BUTTON_EXCLUIR").click();
  await expect(dialogo(page)).toContainText("Deseja realmente excluir estes feriados?");
  const envio = page.waitForRequest(chamadaDoLote);
  await dialogo(page).getByRole("button", { name: "Excluir", exact: true }).click();

  const { codigos_uuid: enviados } = (await envio).postDataJSON() as { codigos_uuid: string[] };
  const ordenar = (codigos: string[]) => [...codigos].sort((a, b) => a.localeCompare(b));
  expect(ordenar(enviados)).toEqual(ordenar(ids));
  await expect(page.getByText("Tipos de feriado excluídos com sucesso.")).toBeVisible();
  await expect(page.getByText("Sem dados")).toBeVisible();
  await print(page, "13-exclusao-lote-concluida", (arquivo) => testInfo.outputPath(arquivo));
  expect([await statusNaApi(request, ids[0]), await statusNaApi(request, ids[1])]).toEqual([404, 404]);
});

test("no lote, o backend recusa o código que sumiu e a tela limpa a seleção", async ({ page, request }, testInfo) => {
  const prefixo = `Lote falho e2e ${sufixo}`;
  const mantido = await criarPelaApi(request, { nome: `${prefixo} A` });
  const sumido = await criarPelaApi(request, { nome: `${prefixo} B` });
  await page.goto(lista);
  await filtrarLista(page, prefixo);
  await selecionarTodos(page);
  expect((await request.delete(`${api}/${sumido}`)).status()).toBe(204);

  await page.locator("#SGP_BUTTON_EXCLUIR").click();
  const recusa = page.waitForResponse(respostaDoLote);
  await dialogo(page).getByRole("button", { name: "Excluir", exact: true }).click();

  expect((await recusa).status()).toBe(409);
  await expect(page.getByText("Nenhum tipo de feriado foi excluído.")).toBeVisible();
  await expect(
    page.getByText("Um ou mais tipos de feriado selecionados não existem mais.")
  ).toBeVisible();
  await print(page, "14-exclusao-lote-id-inexistente", (arquivo) => testInfo.outputPath(arquivo));
  expect(await statusNaApi(request, mantido)).toBe(200);

  const manter = page.getByRole("checkbox", { name: `Selecionar ${prefixo} A` });
  await expect(manter).not.toBeChecked();
  await manter.check();
  await page.locator("#SGP_BUTTON_EXCLUIR").click();
  await expect(dialogo(page)).toContainText("Deseja realmente excluir este feriado?");
  const segunda = page.waitForResponse(resposta("DELETE"));
  await dialogo(page).getByRole("button", { name: "Excluir", exact: true }).click();
  expect((await segunda).status()).toBe(204);
  expect(await statusNaApi(request, mantido)).toBe(404);
});

test("no lote, um tipo com eventos impede a exclusão de todos", async ({ page, request }, testInfo) => {
  const vinculado = await acharFeriadoComEventos(request);
  test.skip(!vinculado, "Nenhum tipo de feriado com eventos no banco usado.");
  const outro = await criarPelaApi(request, {
    nome: `${vinculado!.nome} e2e ${sufixo}`.slice(0, 50),
  });
  await page.goto(lista);
  await filtrarLista(page, vinculado!.nome);
  await selecionarTodos(page);

  await page.locator("#SGP_BUTTON_EXCLUIR").click();
  await dialogo(page).getByRole("button", { name: "Excluir", exact: true }).click();

  await expect(page.getByText("Nenhum tipo de feriado foi excluído.")).toBeVisible();
  await expect(
    page.getByText(
      `O feriado '${vinculado!.nome}' possui eventos vinculados e não pode ser alterado nem excluído.`
    )
  ).toBeVisible();
  await print(page, "15-exclusao-lote-vinculado", (arquivo) => testInfo.outputPath(arquivo));
  expect(await statusNaApi(request, outro)).toBe(200);
  expect(await statusNaApi(request, vinculado!.id)).toBe(200);
});

test("pelo formulário, exclui e avisa quando o código já não existe", async ({ page, request }, testInfo) => {
  const excluido = await criarPelaApi(request, { nome: `Form e2e ${sufixo} A` });
  await page.goto(`${lista}/editar/${excluido}`);
  await expect(nome(page)).toHaveValue(`Form e2e ${sufixo} A`);
  await botao(page, "Excluir").click();
  await expect(dialogo(page)).toContainText("Deseja realmente excluir este feriado?");
  await dialogo(page).getByRole("button", { name: "Excluir", exact: true }).click();
  await expect(page.getByText("Tipo de feriado excluído com sucesso.")).toBeVisible();
  await expect(page).toHaveURL(lista);

  const sumido = await criarPelaApi(request, { nome: `Form e2e ${sufixo} B` });
  await page.goto(`${lista}/editar/${sumido}`);
  await expect(nome(page)).toHaveValue(`Form e2e ${sufixo} B`);
  expect((await request.delete(`${api}/${sumido}`)).status()).toBe(204);
  await botao(page, "Excluir").click();
  const recusa = page.waitForResponse(resposta("DELETE"));
  await dialogo(page).getByRole("button", { name: "Excluir", exact: true }).click();

  expect((await recusa).status()).toBe(404);
  await expect(page.getByText("O tipo de feriado informado não foi encontrado.")).toBeVisible();
  await expect(page).toHaveURL(`${lista}/editar/${sumido}`);
  await print(page, "16-exclusao-formulario-inexistente", (arquivo) => testInfo.outputPath(arquivo));
});

test("acomoda o formulário numa tela pequena", async ({ page, request }, testInfo) => {
  const nomeFeriado = `Celular e2e ${sufixo}`;
  const id = await criarPelaApi(request, { nome: nomeFeriado });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${lista}/editar/${id}`);
  await expect(nome(page)).toHaveValue(nomeFeriado);

  expect(await page.evaluate(() => document.documentElement.scrollWidth <= globalThis.innerWidth)).toBe(true);
  await print(page, "17-alteracao-celular", (arquivo) => testInfo.outputPath(arquivo));
});
