import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { FormikProps } from "formik";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ROTAS, type PermissoesTela } from "../../core/constantes";
import type { FechamentoAbertura } from "../../core/regras/fechamentoAbertura";
import { createMockStore } from "../../mocks/mockStore";
import PeriodoFechamentoAbertura from "./PeriodoFechamentoAbertura";

const mocks = vi.hoisted(() => ({
  confirmar: vi.fn(),
  sucesso: vi.fn(),
  exibirErrosApi: vi.fn(),
  listarCalendariosAbrangencia: vi.fn(),
  obterPorTipoCalendario: vi.fn(),
  salvar: vi.fn(),
  auditoria: vi.fn(),
}));

vi.mock("../../componentes/ui/Auditoria", () => ({
  Auditoria: (propriedades: Record<string, unknown>) => {
    mocks.auditoria(propriedades);
    return <div>Auditoria</div>;
  },
}));

vi.mock("../../core/config/alertas", () => ({
  confirmar: mocks.confirmar,
  sucesso: mocks.sucesso,
  exibirErrosApi: mocks.exibirErrosApi,
}));

vi.mock("../../services/periodoFechamentoService", () => ({
  periodoFechamentoService: {
    listarCalendariosAbrangencia: mocks.listarCalendariosAbrangencia,
    obterPorTipoCalendario: mocks.obterPorTipoCalendario,
    salvar: mocks.salvar,
  },
  errosCamposFechamento: (falha: { campos?: Record<string, string> }) =>
    falha.campos ?? {},
}));

vi.mock("../../componentes/ui/CampoData", () => ({
  CampoData: ({
    form,
    name,
    placeholder,
    desabilitado,
    onChange,
  }: {
    form: FormikProps<Record<string, unknown>>;
    name: string;
    placeholder: string;
    desabilitado?: boolean;
    onChange?: () => void;
  }) => {
    const valor = form.values[name];
    const valorInput =
      typeof valor === "string"
        ? valor.slice(0, 10)
        : valor &&
            typeof valor === "object" &&
            "format" in valor &&
            typeof valor.format === "function"
          ? (valor.format as (formato: string) => string)("YYYY-MM-DD")
          : "";
    const mensagem = form.touched[name]
      ? (form.errors[name] as string | undefined)
      : undefined;
    return (
      <div className={mensagem ? "campo-invalido" : undefined}>
        <label>
          {placeholder}
          <input
            type="date"
            aria-label={placeholder}
            disabled={desabilitado}
            value={valorInput}
            onChange={(evento) => {
              void form.setFieldValue(name, evento.target.value);
              void form.setFieldTouched(name, true, false);
              onChange?.();
            }}
          />
        </label>
        {mensagem && <span>{mensagem}</span>}
      </div>
    );
  },
}));

vi.mock("../../componentes/ui/SelectAutocomplete", () => ({
  SelectAutocomplete: ({
    id,
    label,
    lista,
    value,
    disabled,
    onSelect,
    handleSearch,
  }: {
    id: string;
    label: string;
    lista: { id?: number | string; descricao: string }[];
    value?: string;
    disabled?: boolean;
    onSelect?: (descricao: string) => void;
    handleSearch?: (texto: string) => void;
  }) => (
    <>
    <input
      aria-label="Pesquisar"
      onChange={(evento) => handleSearch?.(evento.target.value)}
    />
    <label htmlFor={id}>
      {label}
      <select
        id={id}
        aria-label={label}
        disabled={disabled}
        value={value || ""}
        onChange={(evento) => onSelect?.(evento.target.value)}
      >
        <option value="">Selecione</option>
        {lista.map((item) => (
          <option key={item.id} value={item.descricao}>
            {item.descricao}
          </option>
        ))}
      </select>
    </label>
    </>
  ),
}));

const CALENDARIO = "00000000-0000-4000-8000-000000000001";
const SEMESTRAL = "00000000-0000-4000-8000-000000000002";
const calendarios = [
  {
    id: CALENDARIO,
    descricao: "Calendário Fundamental 2026",
    periodo: 1,
    anoLetivo: 2026,
  },
  {
    id: SEMESTRAL,
    descricao: "Calendário EJA 2026",
    periodo: 2,
    anoLetivo: 2026,
  },
];

const resposta = (
  codigo = CALENDARIO,
  quantidade = 4,
  existente = true,
): FechamentoAbertura => ({
  id: existente ? 100 : 0,
  tipoCalendarioId: codigo,
  ehRegistroExistente: existente,
  migrado: false,
  criadoEm: existente ? "2026-01-05T10:00:00-03:00" : undefined,
  criadoPor: existente ? "Pessoa de Teste" : undefined,
  criadoRF: existente ? "000123" : undefined,
  fechamentosBimestres: Array.from({ length: quantidade }, (_, indice) => ({
    id: existente ? 200 + indice : 0,
    bimestre: indice + 1,
    periodoEscolarId: 101 + indice,
    inicioDoFechamento: `2026-${String(indice * 2 + 1).padStart(2, "0")}-01T00:00:00-03:00`,
    finalDoFechamento: `2026-${String(indice * 2 + 2).padStart(2, "0")}-20T00:00:00-03:00`,
    inicioMinimo: "2026-01-01T00:00:00-03:00",
    finalMaximo: "2026-12-31T23:59:59-03:00",
  })),
});

const renderizar = (
  permissoes: PermissoesTela = {
    podeConsultar: true,
    podeIncluir: true,
    podeAlterar: true,
  },
) => {
  const store = createMockStore({
    usuario: {
      logado: true,
      permissoes: { [ROTAS.PERIODO_FECHAMENTO_ABERTURA]: permissoes },
    },
    navegacao: { rotaAtiva: ROTAS.PERIODO_FECHAMENTO_ABERTURA },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[ROTAS.PERIODO_FECHAMENTO_ABERTURA]}>
        <PeriodoFechamentoAbertura />
      </MemoryRouter>
    </Provider>,
  );
};

const selecionar = async (descricao = calendarios[0].descricao) => {
  const seletor = screen.getByLabelText("Calendário") as HTMLSelectElement;
  await waitFor(() => expect(seletor.options).toHaveLength(3));
  fireEvent.change(seletor, { target: { value: descricao } });
};

describe("PeriodoFechamentoAbertura", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.confirmar.mockResolvedValue(true);
    mocks.listarCalendariosAbrangencia.mockResolvedValue(calendarios);
    mocks.obterPorTipoCalendario.mockResolvedValue(resposta());
    mocks.salvar.mockResolvedValue({
      ...resposta(),
      alteradoEm: "2026-02-01T10:00:00Z",
      alteradoPor: "Pessoa de Teste",
      alteradoRF: "000123",
    });
  });

  it("lista os calendários da API e exibe o fechamento cadastrado", async () => {
    renderizar();
    await selecionar();

    expect(await screen.findAllByRole("group")).toHaveLength(4);
    expect(
      (screen.getByRole("button", { name: "Alterar" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(mocks.auditoria).toHaveBeenCalledWith(
      expect.objectContaining({
        criadoEm: "2026-01-05T10:00:00-03:00",
        utilizarUTC: false,
      }),
    );
    expect(mocks.obterPorTipoCalendario).toHaveBeenCalledWith(CALENDARIO);
  });

  it("usa as datas iniciais e permite cadastrar quando ainda não há fechamento", async () => {
    mocks.obterPorTipoCalendario.mockResolvedValue(
      resposta(SEMESTRAL, 2, false),
    );
    renderizar();
    await selecionar(calendarios[1].descricao);

    const inicios = await screen.findAllByLabelText("Início do Bimestre");
    expect(inicios).toHaveLength(2);
    await waitFor(() =>
      expect((inicios[0] as HTMLInputElement).value).toBe("2026-01-01"),
    );
    expect(
      (screen.getByRole("button", { name: "Cadastrar" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
  });

  it("informa calendário sem períodos escolares e bloqueia o cadastro", async () => {
    mocks.obterPorTipoCalendario.mockRejectedValue({
      response: {
        status: 404,
        data: {
          codigo: "PERIODO_FECHAMENTO_PERIODOS_NAO_ENCONTRADOS",
          mensagens: ["Período escolar não encontrado."],
        },
      },
    });
    renderizar();
    await selecionar();

    expect(
      await screen.findByText("Período escolar não encontrado."),
    ).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "Cadastrar" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(screen.queryByRole("group")).toBeNull();
  });

  it("envia todos os bimestres e reflete a resposta salva", async () => {
    renderizar();
    await selecionar();
    const primeiro = (await screen.findAllByLabelText(
      "Início do Bimestre",
    ))[0] as HTMLInputElement;
    fireEvent.change(primeiro, { target: { value: "2026-01-02" } });
    fireEvent.click(screen.getByRole("button", { name: "Alterar" }));

    await waitFor(() => expect(mocks.salvar).toHaveBeenCalledOnce());
    expect(
      mocks.salvar.mock.calls[0][0].fechamentosBimestres,
    ).toHaveLength(4);
    expect(mocks.sucesso).toHaveBeenCalledWith("Períodos salvos com sucesso.");
  });

  it("destaca o bimestre e o campo indicados pelo domínio", async () => {
    mocks.salvar.mockRejectedValue({
      campos: {
        bimestre1InicioDoFechamento: "DATA_INVALIDA: Data inicial inválida.",
      },
      response: {
        status: 400,
        data: { mensagens: ["A data inicial deve ser anterior à final."] },
      },
    });
    renderizar();
    await selecionar();
    const primeiro = (await screen.findAllByLabelText(
      "Início do Bimestre",
    ))[0] as HTMLInputElement;
    fireEvent.change(primeiro, { target: { value: "2026-01-02" } });
    fireEvent.click(screen.getByRole("button", { name: "Alterar" }));

    expect(
      await screen.findByText("DATA_INVALIDA: Data inicial inválida."),
    ).toBeTruthy();
    expect(primeiro.closest(".campo-invalido")).toBeTruthy();
    expect(mocks.exibirErrosApi).toHaveBeenCalled();
  });

  it("aguarda o fim da digitação para pesquisar os calendários", async () => {
    renderizar();
    await waitFor(() =>
      expect(mocks.listarCalendariosAbrangencia).toHaveBeenCalledWith(""),
    );
    mocks.listarCalendariosAbrangencia.mockClear();
    vi.useFakeTimers();

    try {
      const campo = screen.getByLabelText("Pesquisar");
      fireEvent.change(campo, { target: { value: "ej" } });
      await act(() => vi.advanceTimersByTimeAsync(499));
      fireEvent.change(campo, { target: { value: "eja" } });
      await act(() => vi.advanceTimersByTimeAsync(499));
      expect(mocks.listarCalendariosAbrangencia).not.toHaveBeenCalled();

      await act(() => vi.advanceTimersByTimeAsync(1));
      expect(mocks.listarCalendariosAbrangencia).toHaveBeenCalledOnce();
      expect(mocks.listarCalendariosAbrangencia).toHaveBeenCalledWith("eja");
    } finally {
      vi.useRealTimers();
    }
  });

  it("não consulta dados sem permissão", async () => {
    renderizar({});

    expect(
      await screen.findByText(
        "Você não tem permissão para consultar períodos de fechamento.",
      ),
    ).toBeTruthy();
    expect(
      (screen.getByLabelText("Calendário") as HTMLSelectElement).disabled,
    ).toBe(true);
    expect(mocks.listarCalendariosAbrangencia).not.toHaveBeenCalled();
    expect(mocks.obterPorTipoCalendario).not.toHaveBeenCalled();
  });
});
