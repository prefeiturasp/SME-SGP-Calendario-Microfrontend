import { expect, test, type Page } from "@playwright/test";

const rota = "/calendario-escolar/eventos";
const calendario = "2025 - EFM - CALENDÁRIO DE ATIVIDADES - ENS FUND E MEDIO";
const chamadas = new WeakMap<Page, string[]>();

// Eventos do mock que reproduzem os bloqueios (ver cenarios.mock.ts).
const COM_COMUNICADO = "Conselho de classe final";
const EM_APROVACAO = "Reunião de pais - 2º bimestre";

const selecionarCalendario = async (page: Page) => {
  const campo = page.getByRole("combobox", { name: /Calendário/ });
  await campo.fill(calendario);
  await page.locator(".ant-select-item-option").filter({ hasText: calendario }).click();
};

const abrirEvento = async (page: Page, nome: string) => {
  await page.getByPlaceholder("Pesquise o evento pelo nome").fill(nome);
  await page.getByText(nome, { exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Cadastro de eventos do calendário escolar",
  );
};

test.beforeEach(async ({ page }) => {
  const requisicoes: string[] = [];
  chamadas.set(page, requisicoes);
  // O backend fica bloqueado: a tela só pode usar os dados mockados.
  await page.route(/\/api(?:\/|$)/, async (route) => {
    requisicoes.push(route.request().url());
    await route.abort();
  });
  await page.goto(rota);
  await selecionarCalendario(page);
});

test.afterEach(async ({ page }) => {
  expect(chamadas.get(page), "A tela não pode depender de requisições à API").toEqual([]);
});

test("a listagem abre o evento na tela de alteração com os campos preenchidos", async ({ page }) => {
  await abrirEvento(page, COM_COMUNICADO);

  await expect(page.getByPlaceholder("Nome do evento")).toHaveValue(COM_COMUNICADO);
  await expect(page.getByRole("button", { name: "Alterar", exact: true })).toBeDisabled();
  await expect(page.locator("#SGP_BUTTON_EXCLUIR")).toBeEnabled();
});

test("evento aguardando aprovação mostra o selo", async ({ page }) => {
  await abrirEvento(page, EM_APROVACAO);

  await expect(page.getByText("Aguardando aprovação")).toBeVisible();
});

test("a exclusão é recusada quando há comunicado vigente", async ({ page }) => {
  await abrirEvento(page, COM_COMUNICADO);

  await page.locator("#SGP_BUTTON_EXCLUIR").click();
  await page.getByRole("button", { name: "Excluir", exact: true }).last().click();

  await expect(page.getByText(/Existem comunicados vigentes vinculados/)).toBeVisible();
  await expect(page.getByPlaceholder("Nome do evento")).toHaveValue(COM_COMUNICADO);
});

test("voltar sem alterações retorna à listagem", async ({ page }) => {
  await abrirEvento(page, COM_COMUNICADO);

  await page.locator("#SGP_BUTTON_VOLTAR").click();

  await expect(page.getByPlaceholder("Pesquise o evento pelo nome")).toBeVisible();
});
