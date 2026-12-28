import { configure, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getCalendarioApiUrl } from "../../config";
import { ROTAS, type PermissoesTela } from "../../core/constantes";
import { createMockStore } from "../../mocks/mockStore";
import { fechamentoReaberturaService } from "../../services/fechamentoReaberturaService";
import { tipoFeriadoService } from "../../services/tipoFeriadoService";
import { porNome } from "../../test/consultas";
import { tokenComPermissoes } from "../../test/token";
import Calendario from "./calendario";

// A pipeline roda os testes bem mais devagar que a máquina local.
configure({ asyncUtilTimeout: 20000 });

vi.mock("../../services/tipoFeriadoApi", async () => ({
  tipoFeriadoApi: (await import("../../mocks/tipoFeriadoMock")).tipoFeriadoMock,
}));

vi.mock("../../services/fechamentoReaberturaApi", async () => ({
  fechamentoReaberturaApi: (await import("../../mocks/fechamentoReaberturaMock"))
    .fechamentoReaberturaMock,
}));

vi.mock("../../services/calendarioService", () => ({
  calendarioService: {
    listarTiposCalendario: vi.fn().mockResolvedValue({
      data: { itens: [], totalItens: 0, paginaAtual: 1, tamanhoPagina: 10 },
    }),
    listarModalidades: vi.fn().mockResolvedValue({ data: [] }),
    modalidadeExigeSemestre: vi.fn().mockReturnValue(false),
    excluirTiposCalendario: vi.fn().mockResolvedValue({}),
    obterTipoCalendario: vi.fn().mockResolvedValue({
      data: {
        id: 1,
        nome: "Calendário",
        anoLetivo: 2026,
        modalidade: 1,
        periodo: 1,
        situacao: true,
      },
    }),
    salvarTipoCalendario: vi.fn().mockResolvedValue({}),
    obterTiposCalendarioAutoComplete: vi.fn().mockResolvedValue({ data: [] }),
    converterModalidade: vi.fn(),
  },
}));

vi.mock("../../services/calendarioEscolarService", () => ({
  calendarioEscolarService: {
    buscarDres: vi.fn().mockResolvedValue({ data: [] }),
    buscarUes: vi.fn().mockResolvedValue({ data: [] }),
    obterTiposCalendario: vi.fn().mockResolvedValue({ data: [] }),
    consultarDiasLetivos: vi.fn().mockResolvedValue({ data: {} }),
    obterTiposEventoDoMes: vi.fn().mockResolvedValue({ data: [] }),
    obterEventosDoDia: vi.fn().mockResolvedValue({ data: [] }),
    imprimir: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock("../../services/abrangenciaService", () => ({
  abrangenciaService: {
    buscarDres: vi.fn().mockResolvedValue({ data: [] }),
    buscarUes: vi.fn().mockResolvedValue({ data: [] }),
    buscarTodosAnosLetivos: vi.fn().mockResolvedValue({ data: [2026] }),
  },
}));

vi.mock("../../services/periodoFechamentoService", () => ({
  periodoFechamentoService: {
    listarCalendariosAbrangencia: vi.fn().mockResolvedValue([]),
    obterPorTipoCalendario: vi.fn().mockResolvedValue({
      fechamentosBimestres: [],
    }),
    salvar: vi.fn(),
  },
  errosCamposFechamento: () => ({}),
}));

vi.mock("../../services/periodoEscolarService", () => ({
  periodoEscolarService: {
    listarCalendarios: vi.fn().mockResolvedValue([]),
    obterPorTipoCalendario: vi.fn().mockResolvedValue(null),
    salvar: vi.fn(),
  },
}));

vi.mock("../../services/eventoService", () => ({
  eventoService: {
    obterTiposCalendario: vi.fn().mockResolvedValue({ data: [] }),
    buscarDres: vi.fn().mockResolvedValue({ data: [] }),
    buscarUes: vi.fn().mockResolvedValue({ data: [] }),
    obterTiposEvento: vi.fn().mockResolvedValue({ data: { items: [] } }),
    listar: vi.fn().mockResolvedValue({ data: { items: [], totalRegistros: 0 } }),
    deletar: vi.fn().mockResolvedValue({ status: 200, data: [] }),
  },
}));

const renderizar = (rota: string, store = createMockStore()) =>
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[rota]}>
        <Calendario
          apiUrl="http://localhost:5000/api"
          calendarioApiUrl="https://calendario.test/api/v1/"
        />
      </MemoryRouter>
    </Provider>,
  );

const CODIGO_TIPO_FERIADO = "00000000-0000-4000-8000-000000000006";
const ROTA_NOVO_TIPO_FERIADO = `${ROTAS.TIPO_FERIADO}/novo`;
const ROTA_ALTERAR_TIPO_FERIADO = `${ROTAS.TIPO_FERIADO}/editar/${CODIGO_TIPO_FERIADO}`;

const storeComPermissoesDeFeriado = (permissoes: PermissoesTela) =>
  createMockStore({
    usuario: { logado: true, token: tokenComPermissoes(ROTAS.TIPO_FERIADO, permissoes) },
  });

const CODIGO_REABERTURA = "00000000-0000-4000-8000-000000000007";
const CODIGO_CALENDARIO = "00000000-0000-4000-8000-000000000008";
const ROTA_NOVA_REABERTURA = `${ROTAS.PERIODO_FECHAMENTO_REABERTURA}/novo/${CODIGO_CALENDARIO}`;
const ROTA_ALTERAR_REABERTURA = `${ROTAS.PERIODO_FECHAMENTO_REABERTURA}/editar/${CODIGO_REABERTURA}`;
const TITULO_REABERTURA = "Período de Fechamento (Reabertura)";

const storeComPermissoesDeReabertura = (permissoes: PermissoesTela) =>
  createMockStore({
    usuario: {
      logado: true,
      token: tokenComPermissoes(ROTAS.PERIODO_FECHAMENTO_REABERTURA, permissoes),
    },
  });

describe("Calendario", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it.each([
    ["/calendario-escolar", "Calendário escolar"],
    ["/calendario-escolar/eventos", "Eventos do calendário escolar"],
    ["/calendario-escolar/eventos/10", "Eventos do calendário escolar"],
    ["/calendario-escolar/eventos/novo/1", "Cadastro de eventos do calendário escolar"],
    ["/calendario-escolar/eventos/editar/5/1", "Cadastro de eventos do calendário escolar"],
    ["/calendario-escolar/tipo-feriado", "Lista de tipo de feriado"],
    ["/calendario-escolar/tipo-feriado/novo", "Cadastro de tipo de feriado"],
    [`/calendario-escolar/tipo-feriado/editar/${CODIGO_TIPO_FERIADO}`, "Alteração de tipo de feriado"],
    ["/calendario-escolar/periodos-escolares", "Cadastro do período escolar"],
    [
      "/calendario-escolar/periodo-fechamento-abertura",
      "Período de Fechamento (Abertura)",
    ],
    [
      "/calendario-escolar/periodo-fechamento-reabertura",
      "Período de Fechamento (Reabertura)",
    ],
    [
      "/calendario-escolar/periodo-fechamento-reabertura/novo/15",
      "Período de Fechamento (Reabertura)",
    ],
    [
      "/calendario-escolar/tipo-calendario-escolar",
      "Tipo de calendário escolar",
    ],
    [
      "/calendario-escolar/tipo-calendario-escolar/novo",
      "Cadastro do Tipo de Calendário Escolar",
    ],
    [
      "/calendario-escolar/tipo-calendario-escolar/editar/1",
      "Alterar Tipo de Calendário Escolar",
    ],
    ["/calendario-escolar/tipo-eventos/novo", "Cadastro de Tipo de Eventos"],
  ])("exibe %s", async (rota, titulo) => {
    renderizar(rota);
    expect(await screen.findByRole("heading", { name: titulo })).toBeTruthy();
  });

  it("acompanha a URL do host ao entrar na listagem a partir de outra tela", async () => {
    globalThis.history.replaceState(null, "", "/calendario-escolar/tipo-feriado");
    renderizar("/calendario-escolar/periodos-escolares");
    expect(await screen.findByRole("heading", { name: "Lista de tipo de feriado" })).toBeTruthy();
  });

  it("acompanha a URL do host ao abrir a alteração de um tipo de feriado", async () => {
    globalThis.history.replaceState(
      null,
      "",
      `/calendario-escolar/tipo-feriado/editar/${CODIGO_TIPO_FERIADO}`
    );
    renderizar("/calendario-escolar/periodos-escolares");
    expect(
      await screen.findByRole("heading", { name: "Alteração de tipo de feriado" })
    ).toBeTruthy();
  });

  it("usa a URL da API de calendário informada pelo host", () => {
    renderizar("/calendario-escolar/tipo-feriado");
    expect(getCalendarioApiUrl()).toBe("https://calendario.test/api/v1");
  });
});

describe("acesso às telas de tipo de feriado pela URL", () => {
  afterEach(() => {
    for (const metodo of ["listar", "obter"] as const) {
      if (vi.isMockFunction(tipoFeriadoService[metodo]))
        vi.mocked(tipoFeriadoService[metodo]).mockRestore();
    }
  });

  it.each([
    ["a lista sem consultar", ROTAS.TIPO_FERIADO, { podeIncluir: true, podeAlterar: true }],
    ["o cadastro sem incluir", ROTA_NOVO_TIPO_FERIADO, { podeConsultar: true, podeAlterar: true }],
    ["a alteração sem consultar", ROTA_ALTERAR_TIPO_FERIADO, { podeIncluir: true, podeAlterar: true }],
  ])("bloqueia %s e não busca dados", async (_, rota, permissoes) => {
    const listar = vi.spyOn(tipoFeriadoService, "listar");
    const obter = vi.spyOn(tipoFeriadoService, "obter");
    renderizar(rota, storeComPermissoesDeFeriado(permissoes));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Você não tem acesso a esta funcionalidade!"
    );
    expect(porNome("heading", "Acesso negado")).toBeTruthy();
    expect(listar).not.toHaveBeenCalled();
    expect(obter).not.toHaveBeenCalled();
  });

  it.each([
    [ROTAS.TIPO_FERIADO, { podeConsultar: true }, "Lista de tipo de feriado"],
    [ROTA_NOVO_TIPO_FERIADO, { podeIncluir: true }, "Cadastro de tipo de feriado"],
    [ROTA_ALTERAR_TIPO_FERIADO, { podeConsultar: true }, "Alteração de tipo de feriado"],
  ])("libera %s com a permissão exigida pela rota", async (rota, permissoes, titulo) => {
    renderizar(rota, storeComPermissoesDeFeriado(permissoes));

    await waitFor(() => expect(porNome("heading", titulo)).toBeTruthy());
    expect(screen.queryByText("Você não tem acesso a esta funcionalidade!")).toBeNull();
  });
});

describe("acesso às telas de eventos pela URL", () => {
  const storeComPermissoesDeEventos = (permissoes: PermissoesTela) =>
    createMockStore({
      usuario: { logado: true, token: tokenComPermissoes(ROTAS.EVENTOS, permissoes) },
    });

  it.each([
    ["a lista sem consultar", ROTAS.EVENTOS, { podeIncluir: true }],
    ["o cadastro sem incluir", `${ROTAS.EVENTOS}/novo/1`, { podeConsultar: true }],
    ["a alteração sem consultar", `${ROTAS.EVENTOS}/editar/5/1`, { podeIncluir: true }],
  ])("bloqueia %s", async (_, rota, permissoes) => {
    renderizar(rota, storeComPermissoesDeEventos(permissoes));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Você não tem acesso a esta funcionalidade!"
    );
  });

  it.each([
    [ROTAS.EVENTOS, { podeConsultar: true }, "Eventos do calendário escolar"],
    [
      `${ROTAS.EVENTOS}/novo/1`,
      { podeIncluir: true },
      "Cadastro de eventos do calendário escolar",
    ],
  ])("libera %s com a permissão exigida pela rota", async (rota, permissoes, titulo) => {
    renderizar(rota, storeComPermissoesDeEventos(permissoes));

    await waitFor(() => expect(screen.getByText(titulo)).toBeTruthy());
    expect(screen.queryByText("Você não tem acesso a esta funcionalidade!")).toBeNull();
  });
});

describe("acesso às telas de reabertura pela URL", () => {
  afterEach(() => {
    for (const funcao of Object.values(fechamentoReaberturaService)) {
      if (vi.isMockFunction(funcao)) funcao.mockRestore();
    }
  });

  it.each([
    ["a lista sem consultar", ROTAS.PERIODO_FECHAMENTO_REABERTURA, { podeIncluir: true, podeAlterar: true }],
    ["o cadastro sem incluir", ROTA_NOVA_REABERTURA, { podeConsultar: true, podeAlterar: true }],
    ["a alteração sem consultar", ROTA_ALTERAR_REABERTURA, { podeIncluir: true, podeAlterar: true }],
  ])("bloqueia %s e não busca dados", async (_, rota, permissoes) => {
    const listarCalendarios = vi.spyOn(fechamentoReaberturaService, "listarCalendarios");
    const obterPorId = vi.spyOn(fechamentoReaberturaService, "obterPorId");
    renderizar(rota, storeComPermissoesDeReabertura(permissoes));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Você não tem acesso a esta funcionalidade!"
    );
    expect(porNome("heading", "Acesso negado")).toBeTruthy();
    expect(listarCalendarios).not.toHaveBeenCalled();
    expect(obterPorId).not.toHaveBeenCalled();
  });

  it.each([
    [ROTAS.PERIODO_FECHAMENTO_REABERTURA, { podeConsultar: true }],
    [ROTA_NOVA_REABERTURA, { podeIncluir: true }],
    [ROTA_ALTERAR_REABERTURA, { podeConsultar: true }],
  ])("libera %s com a permissão exigida pela rota", async (rota, permissoes) => {
    renderizar(rota, storeComPermissoesDeReabertura(permissoes));

    await waitFor(() => expect(porNome("heading", TITULO_REABERTURA)).toBeTruthy());
    expect(screen.queryByText("Você não tem acesso a esta funcionalidade!")).toBeNull();
  });
});
