// A API do Calendário e a abrangência do SGP são simuladas com dados fictícios.
import { loadEnv } from "vite";
import { expect, test, type Page, type Route } from "@playwright/test";

// Mesma base que o app usa: VITE_CALENDARIO_API ou, sem ela, {VITE_SGP_API}/v1.
const env = loadEnv("development", process.cwd(), "VITE_");
const semBarraFinal = (url = "") => url.replace(/\/$/, "");
const baseCalendario =
  semBarraFinal(env.VITE_CALENDARIO_API) ||
  (env.VITE_SGP_API ? `${semBarraFinal(env.VITE_SGP_API)}/v1` : "");
const prefixoCalendario = baseCalendario ? new URL(baseCalendario).pathname.replace(/\/$/, "") : "";
const ehApiCalendario = (url: URL) => !!baseCalendario && url.href.startsWith(`${baseCalendario}/`);

const rota = "/calendario-escolar/eventos";
const CALENDARIO = "00000000-0000-4000-8000-0000000000e1";
const MODALIDADE = "00000000-0000-4000-8000-0000000000e2";
const EVENTO = "00000000-0000-4000-8000-0000000000e3";
const NOME_CALENDARIO = "CALENDARIO FICTICIO E2E";
const NOME_EVENTO = "Evento fictício e2e";

type Cenario = { status: number; exclusao: { status: number; corpo: unknown } };
const cenarios = new WeakMap<Page, Cenario>();
const exclusoes = new WeakMap<Page, string[]>();

const pagina = (itens: unknown[]) => ({
  itens,
  total_itens: itens.length,
  pagina_atual: 1,
  tamanho_pagina: 100,
});

const calendario = {
  codigo_uuid: CALENDARIO,
  nome: NOME_CALENDARIO,
  ano_letivo: 2026,
  periodo: 1,
  descricao_periodo: "Anual",
  modalidade: MODALIDADE,
  semestre: null,
  situacao: true,
};

const itemDaLista = (status: number) => ({
  id: 1,
  codigo_uuid: EVENTO,
  tipo_calendario_id: 1,
  tipo_calendario_uuid: CALENDARIO,
  nome: NOME_EVENTO,
  tipo_evento: { id: 8, descricao: "Tipo fictício" },
  dre_id: "100000",
  ue_id: null,
  descricao_dre_ue: "DRE FICTICIA",
  status,
  criado_por: "FULANO DE TAL",
  criado_rf: "0000001",
  criado_em: "2026-03-01T09:00:00Z",
  data_inicio: "2026-03-10",
  data_fim: "2026-03-10",
});

const detalhe = (status: number) => ({
  id: 1,
  codigo_uuid: EVENTO,
  nome: NOME_EVENTO,
  descricao: null,
  data_inicio: "2026-03-10",
  data_fim: "2026-03-10",
  letivo: 1,
  feriado_id: null,
  feriado_uuid: null,
  tipo_calendario_id: 1,
  tipo_calendario_uuid: CALENDARIO,
  tipo_evento_id: 8,
  dre_id: "100000",
  ue_id: null,
  pode_alterar: status !== 2,
  pode_alterar_excluir_por_perfil_abrangencia: true,
  recorrencia_eventos: null,
  evento_pai_id: null,
  status,
  bimestre: [],
  criado_em: "2026-03-01T09:00:00Z",
  criado_por: "FULANO DE TAL",
  criado_rf: "0000001",
  alterado_em: null,
  alterado_por: null,
  alterado_rf: null,
});

const tipoEvento = {
  id: 8,
  codigo_uuid: "00000000-0000-4000-8000-0000000000e4",
  descricao: "Tipo fictício",
  local_ocorrencia: 5,
  tipo_data: 1,
  letivo: 3,
  ativo: true,
};

const responder = (route: Route, corpo: unknown, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(corpo) });

const simularApi = async (page: Page) => {
  await page.route(/\/v1\/abrangencias\//, (route) => {
    const url = route.request().url();
    if (/\/dres\/[^/]+\/ues/.test(url)) {
      return responder(route, [{ codigo: "900001", nome: "UE FICTICIA" }]);
    }
    return responder(route, [{ codigo: "100000", nome: "DRE FICTICIA" }]);
  });
  await page.route(ehApiCalendario, (route) => {
    const cenario = cenarios.get(page) as Cenario;
    const requisicao = route.request();
    const { pathname } = new URL(requisicao.url());
    const caminho = pathname.slice(prefixoCalendario.length);
    if (caminho.startsWith("/abrangencias/")) return route.fallback();

    if (caminho === "/calendarios/modalidades") {
      return responder(route, pagina([{ codigo_uuid: MODALIDADE, descricao: "FUNDAMENTAL" }]));
    }
    if (caminho === "/calendarios/tipos") return responder(route, pagina([calendario]));
    if (caminho === `/calendarios/tipos/${CALENDARIO}`) return responder(route, calendario);
    if (caminho === "/calendarios/tipos-feriado") return responder(route, pagina([]));
    if (caminho.startsWith("/bimestres/")) return responder(route, { quantidade_bimestres: 4 });
    if (caminho === "/eventos/tipos-de-evento/") return responder(route, pagina([tipoEvento]));
    if (caminho === `/eventos/${EVENTO}/`) return responder(route, detalhe(cenario.status));
    if (caminho === "/eventos/" && requisicao.method() === "DELETE") {
      exclusoes.get(page)?.push(requisicao.postData() ?? "");
      return responder(route, cenario.exclusao.corpo, cenario.exclusao.status);
    }
    if (caminho === "/eventos/") {
      return responder(route, {
        itens: [itemDaLista(cenario.status)],
        total_itens: 1,
        pagina_atual: 1,
        tamanho_pagina: 10,
      });
    }
    return responder(route, { codigo: "NAO_SIMULADO", mensagens: [caminho] }, 404);
  });
};

const iniciar = async (page: Page, cenario: Partial<Cenario> = {}) => {
  cenarios.set(page, {
    status: 1,
    exclusao: { status: 200, corpo: [{ mensagem: "Eventos excluídos com sucesso.", sucesso: true }] },
    ...cenario,
  });
  exclusoes.set(page, []);
  await simularApi(page);
  await page.goto(rota);
  const campo = page.getByRole("combobox", { name: /Calendário/ });
  await campo.fill(NOME_CALENDARIO);
  await page.locator(".ant-select-item-option").filter({ hasText: NOME_CALENDARIO }).click();
};

const abrirEvento = async (page: Page) => {
  // Aguardando aprovação, a lista mostra o nome com o sufixo do status.
  await page.getByText(new RegExp(`^${NOME_EVENTO}`)).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Cadastro de eventos do calendário escolar",
  );
};

test("a listagem abre o evento na tela de alteração com os campos preenchidos", async ({ page }) => {
  await iniciar(page);
  await abrirEvento(page);

  await expect(page).toHaveURL(new RegExp(`/editar/${EVENTO}/${CALENDARIO}`));
  await expect(page.getByPlaceholder("Nome do evento")).toHaveValue(NOME_EVENTO);
  await expect(page.getByRole("button", { name: "Alterar", exact: true })).toBeDisabled();
  await expect(page.locator("#SGP_BUTTON_EXCLUIR")).toBeEnabled();
});

test("evento aguardando aprovação mostra o selo", async ({ page }) => {
  await iniciar(page, { status: 2 });
  await abrirEvento(page);

  await expect(page.getByText("Aguardando aprovação")).toBeVisible();
});

test("a exclusão envia o código UUID e volta à listagem", async ({ page }) => {
  await iniciar(page);
  await abrirEvento(page);

  await page.locator("#SGP_BUTTON_EXCLUIR").click();
  await page.getByRole("button", { name: "Excluir", exact: true }).last().click();

  await expect(page.getByPlaceholder("Pesquise o evento pelo nome")).toBeVisible();
  expect(exclusoes.get(page)).toEqual([JSON.stringify({ codigos_uuid: [EVENTO] })]);
});

test("a exclusão recusada pela API mostra o motivo e fica na tela", async ({ page }) => {
  await iniciar(page, {
    exclusao: {
      status: 403,
      corpo: {
        codigo: "PERMISSION_DENIED",
        mensagens: ["O seu perfil de usuário não permite esta operação neste evento."],
      },
    },
  });
  await abrirEvento(page);

  await page.locator("#SGP_BUTTON_EXCLUIR").click();
  await page.getByRole("button", { name: "Excluir", exact: true }).last().click();

  await expect(page.getByText(/não permite esta operação neste evento/)).toBeVisible();
  await expect(page.getByPlaceholder("Nome do evento")).toHaveValue(NOME_EVENTO);
});

test("voltar sem alterações retorna à listagem", async ({ page }) => {
  await iniciar(page);
  await abrirEvento(page);

  await page.locator("#SGP_BUTTON_VOLTAR").click();

  await expect(page.getByPlaceholder("Pesquise o evento pelo nome")).toBeVisible();
});
