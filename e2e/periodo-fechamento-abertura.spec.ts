import { expect, test, type Page, type Route } from "@playwright/test";

const ROTA = "/calendario-escolar/periodo-fechamento-abertura";
const CALENDARIO = "00000000-0000-4000-8000-0000000000f1";
const NOME = "CALENDÁRIO FICTÍCIO 2026";

const pagina = (itens: unknown[]) => ({
  itens,
  total_itens: itens.length,
  pagina_atual: 1,
  tamanho_pagina: 100,
});
const calendario = {
  codigo_uuid: CALENDARIO,
  nome: NOME,
  ano_letivo: 2026,
  periodo: 1,
  descricao_periodo: "Anual",
  modalidade: "00000000-0000-4000-8000-0000000000f2",
  semestre: null,
  situacao: true,
};
const bimestres = () =>
  Array.from({ length: 4 }, (_, indice) => ({
    id: 0,
    bimestre: indice + 1,
    periodoEscolarId: 101 + indice,
    inicioDoFechamento: `2026-${String(indice * 2 + 1).padStart(2, "0")}-01T00:00:00-03:00`,
    finalDoFechamento: `2026-${String(indice * 2 + 2).padStart(2, "0")}-20T00:00:00-03:00`,
    inicioMinimo: "2026-01-01T00:00:00-03:00",
    finalMaximo: "2026-12-31T23:59:59-03:00",
  }));
const resposta = (existente = false) => ({
  id: existente ? 10 : 0,
  tipoCalendarioId: CALENDARIO,
  dreId: null,
  ueId: null,
  ehRegistroExistente: existente,
  migrado: false,
  aplicacao: 1,
  fechamentosBimestres: bimestres(),
  criadoEm: existente ? "2026-01-10T10:00:00Z" : null,
  criadoPor: existente ? "Pessoa E2E" : null,
  criadoRF: existente ? "000123" : null,
  alteradoEm: null,
  alteradoPor: null,
  alteradoRF: null,
});
const responder = (route: Route, corpo: unknown, status = 200) =>
  route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(corpo),
  });

const selecionar = async (page: Page) => {
  const campo = page.getByRole("combobox", { name: /Calendário/ });
  await campo.fill(NOME);
  await page.locator(".ant-select-item-option").filter({ hasText: NOME }).click();
};

test("cadastra todos os bimestres e recarrega o fechamento salvo", async ({
  page,
}) => {
  let existente = false;
  let payload: Record<string, unknown> | undefined;
  await page.route(/\/api-calendario\//, (route) => {
    const requisicao = route.request();
    const caminho = new URL(requisicao.url()).pathname.replace(
      /^.*\/api-calendario/,
      "",
    );
    if (caminho === "/abrangencia/calendarios") {
      return responder(route, pagina([calendario]));
    }
    if (caminho === "/periodos/fechamentos/aberturas") {
      if (requisicao.method() === "POST") {
        payload = requisicao.postDataJSON() as Record<string, unknown>;
        existente = true;
        return responder(route, null);
      }
      return responder(route, resposta(existente));
    }
    return responder(route, { mensagens: [caminho] }, 404);
  });

  await page.goto(ROTA);
  await selecionar(page);

  await expect(page.getByRole("group")).toHaveCount(4);
  await expect(page.getByRole("button", { name: "Cadastrar" })).toBeEnabled();
  await page.getByRole("button", { name: "Cadastrar" }).click();

  await expect(page.getByText("Períodos salvos com sucesso.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Alterar" })).toBeDisabled();
  await expect(page.getByText(/INSERIDO por Pessoa E2E/)).toBeVisible();
  expect(payload?.tipoCalendarioId).toBe(CALENDARIO);
  expect(payload?.aplicacao).toBe(1);
  expect(payload?.fechamentosBimestres).toHaveLength(4);
});

test("bloqueia o cadastro quando o calendário não possui períodos escolares", async ({
  page,
}) => {
  await page.route(/\/api-calendario\//, (route) => {
    const caminho = new URL(route.request().url()).pathname.replace(
      /^.*\/api-calendario/,
      "",
    );
    if (caminho === "/abrangencia/calendarios") {
      return responder(route, pagina([calendario]));
    }
    return responder(
      route,
      {
        codigo: "PERIODO_FECHAMENTO_PERIODOS_NAO_ENCONTRADOS",
        mensagens: ["Período escolar não encontrado."],
      },
      404,
    );
  });

  await page.goto(ROTA);
  await selecionar(page);

  await expect(page.getByRole("alert")).toContainText(
    "Período escolar não encontrado.",
  );
  await expect(page.getByRole("button", { name: "Cadastrar" })).toBeDisabled();
  await expect(page.getByRole("group")).toHaveCount(0);
});
