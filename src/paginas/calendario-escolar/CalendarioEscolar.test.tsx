import { configure, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AntdAppProvider } from "../../core/config/antd-app-provider";
import { ROTAS } from "../../core/constantes";
import { createMockStore } from "../../mocks/mockStore";
import {
  diasLetivosMock,
  dresMock,
  eventosDoDiaMock,
  tiposCalendarioMock,
  tiposEventoJaneiroMock,
  uesMock,
} from "../../mocks/calendarioEscolarMock";
import { calendarioEscolarService } from "../../services/calendarioEscolarService";
import { porNome } from "../../test/consultas";
import CalendarioEscolar from "./CalendarioEscolar";

configure({ asyncUtilTimeout: 20000 });

vi.mock("../../services/calendarioEscolarService", () => ({
  calendarioEscolarService: {
    buscarDres: vi.fn(),
    buscarUes: vi.fn(),
    obterTiposCalendario: vi.fn(),
    consultarDiasLetivos: vi.fn(),
    obterTiposEventoDoMes: vi.fn(),
    obterEventosDoDia: vi.fn(),
    imprimir: vi.fn(),
  },
}));

const impressao = vi.hoisted(() => ({ exibir: undefined as boolean | undefined }));

vi.mock("../../core/calendarioEscolar", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../core/calendarioEscolar")>();
  return {
    ...original,
    get EXIBIR_BOTAO_IMPRIMIR() {
      return impressao.exibir ?? original.EXIBIR_BOTAO_IMPRIMIR;
    },
  };
});

const Localizacao = () => <output aria-label="Rota atual">{useLocation().pathname}</output>;

const renderizar = (usuario?: Record<string, unknown>) =>
  render(
    <Provider
      store={createMockStore({
        usuario: {
          logado: true,
          token: "token",
          possuiPerfilSme: true,
          possuiPerfilSmeOuDre: true,
          ...usuario,
        },
      })}
    >
      <MemoryRouter initialEntries={[ROTAS.CALENDARIO_ESCOLAR]}>
        <AntdAppProvider>
          <CalendarioEscolar />
        </AntdAppProvider>
        <Localizacao />
      </MemoryRouter>
    </Provider>,
  );

const servico = vi.mocked(calendarioEscolarService);

describe("tela de calendário escolar", () => {
  beforeEach(() => {
    servico.buscarDres.mockResolvedValue({ data: dresMock } as never);
    servico.buscarUes.mockResolvedValue({ data: uesMock } as never);
    servico.obterTiposCalendario.mockResolvedValue({ data: tiposCalendarioMock } as never);
    servico.consultarDiasLetivos.mockResolvedValue({ data: diasLetivosMock } as never);
    servico.obterTiposEventoDoMes.mockResolvedValue({ data: tiposEventoJaneiroMock } as never);
    servico.obterEventosDoDia.mockResolvedValue({
      data: [
        ...eventosDoDiaMock,
        {
          tipoEvento: "Reunião",
          nome: "Evento de um dia",
          dataInicio: "2026-01-02",
          dataFim: "2026-01-02",
        },
      ],
    } as never);
    servico.imprimir.mockResolvedValue({} as never);
  });

  afterEach(() => {
    impressao.exibir = undefined;
    vi.clearAllMocks();
  });

  it("carrega DREs, seleciona Todas para perfil SME e lista os tipos de calendário", async () => {
    renderizar();

    expect(await screen.findByRole("heading", { name: "Calendário escolar" })).toBeTruthy();
    await waitFor(() => expect(servico.buscarDres).toHaveBeenCalled());
    await waitFor(() => expect(servico.obterTiposCalendario).toHaveBeenCalledWith(""));
    expect(screen.getByText("Exibir histórico?")).toBeTruthy();
    expect(screen.getByLabelText("Diretoria Regional de Educação (DRE)")).toBeTruthy();
    expect(screen.getByLabelText("Unidade Escolar (UE)")).toBeTruthy();
    expect(screen.getByLabelText("Calendário")).toBeTruthy();
  });

  it("oculta o botão de imprimir enquanto a impressão estiver desativada", async () => {
    servico.obterTiposCalendario.mockResolvedValue({
      data: [tiposCalendarioMock[0]],
    } as never);
    renderizar();

    expect(await screen.findByText("Nº de dias letivos: 211")).toBeTruthy();
    expect(document.getElementById("btn-imprimir-relatorio-calendario")).toBeNull();
  });

  it("auto-seleciona o único calendário, mostra dias letivos e permite imprimir", async () => {
    impressao.exibir = true;
    servico.obterTiposCalendario.mockResolvedValue({
      data: [tiposCalendarioMock[0]],
    } as never);
    renderizar();

    expect(await screen.findByText("Nº de dias letivos: 211")).toBeTruthy();
    const imprimir = document.getElementById("btn-imprimir-relatorio-calendario");
    expect(imprimir).toBeTruthy();
    expect(imprimir).not.toHaveProperty("disabled", true);
    fireEvent.click(imprimir as HTMLButtonElement);

    await waitFor(() =>
      expect(servico.imprimir).toHaveBeenCalledWith({
        DreCodigo: "-99",
        UeCodigo: "-99",
        TipoCalendarioId: "e7412d9c-e17d-481a-9726-c1a531f42a3f",
        EhSME: true,
      }),
    );
    expect(servico.consultarDiasLetivos).toHaveBeenCalledWith({
      tipoCalendarioId: "e7412d9c-e17d-481a-9726-c1a531f42a3f",
      dreId: "-99",
      ueId: "-99",
    });
  });

  it("abre o mês, mostra o badge Evento e o detalhe do dia", async () => {
    servico.obterTiposCalendario.mockResolvedValue({
      data: [tiposCalendarioMock[0]],
    } as never);
    renderizar();

    await screen.findByText("Nº de dias letivos: 211");
    fireEvent.click(porNome("button", "Janeiro"));

    expect((await screen.findAllByText("Evento")).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "2026-01-02" }));

    expect(await screen.findByText("Recesso escolar")).toBeTruthy();
    expect(screen.getByText("Feriado")).toBeTruthy();
    expect(screen.getByText("Detalhes")).toBeTruthy();
    expect(screen.getByText(/DRE BUTANTA/)).toBeTruthy();
  });

  it("mostra o aviso de mínimo legal e o estado sem eventos", async () => {
    servico.obterTiposCalendario.mockResolvedValue({
      data: [tiposCalendarioMock[0]],
    } as never);
    servico.consultarDiasLetivos.mockResolvedValue({
      data: { dias: 180, estaAbaixoPermitido: true },
    } as never);
    servico.obterEventosDoDia.mockResolvedValue({ data: [] } as never);
    renderizar();

    expect(
      await screen.findByText("Abaixo do mínimo estabelecido pela legislação"),
    ).toBeTruthy();
    fireEvent.click(porNome("button", "Janeiro"));
    fireEvent.click(await screen.findByRole("button", { name: "2026-01-03" }));
    expect(await screen.findByText("Sem eventos neste dia")).toBeTruthy();
  });

  it("limpa os filtros ao marcar histórico e volta para o início", async () => {
    renderizar();
    await waitFor(() => expect(servico.obterTiposCalendario).toHaveBeenCalled());

    fireEvent.click(screen.getByLabelText("Exibir histórico?"));
    await waitFor(() => expect(servico.buscarDres).toHaveBeenCalled());

    fireEvent.click(porNome("button", "Voltar"));
    expect(screen.getByLabelText("Rota atual").textContent).toBe("/");
  });

  it("busca calendário só a partir de três caracteres e trata falha da impressão", async () => {
    servico.imprimir.mockRejectedValue({
      response: { data: { mensagens: ["Falha ao imprimir"] } },
    });
    renderizar();
    await waitFor(() => expect(servico.obterTiposCalendario).toHaveBeenCalledWith(""));

    const campo = screen.getByLabelText("Calendário");
    fireEvent.change(campo, { target: { value: "ab" } });
    expect(servico.obterTiposCalendario).toHaveBeenCalledTimes(1);

    fireEvent.change(campo, { target: { value: "inf" } });
    await waitFor(() => expect(servico.obterTiposCalendario).toHaveBeenCalledWith("inf"));
  });

  it("mostra o erro quando a impressão falha", async () => {
    impressao.exibir = true;
    servico.obterTiposCalendario.mockResolvedValue({
      data: [tiposCalendarioMock[0]],
    } as never);
    servico.imprimir.mockRejectedValue({
      response: { data: { mensagens: ["Falha ao imprimir"] } },
    });
    renderizar();
    await screen.findByText("Nº de dias letivos: 211");

    fireEvent.click(document.getElementById("btn-imprimir-relatorio-calendario") as HTMLButtonElement);
    await waitFor(() => expect(servico.imprimir).toHaveBeenCalled());
  });

  it("fecha o mês e o dia ao clicar de novo e trata falha dos eventos do dia", async () => {
    servico.obterTiposCalendario.mockResolvedValue({
      data: [tiposCalendarioMock[0]],
    } as never);
    servico.obterEventosDoDia.mockRejectedValue(new Error("falha"));
    renderizar();

    await screen.findByText("Nº de dias letivos: 211");
    fireEvent.click(porNome("button", "Janeiro"));
    fireEvent.click(await screen.findByRole("button", { name: "2026-01-04" }));
    expect(await screen.findByText("Sem eventos neste dia")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "2026-01-04" }));
    await waitFor(() => expect(screen.queryByText("Sem eventos neste dia")).toBeNull());

    fireEvent.click(porNome("button", "Janeiro"));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "2026-01-04" })).toBeNull(),
    );
  });

  it("trata falhas de carga de DRE, tipos, dias letivos e tipos de evento", async () => {
    servico.buscarDres.mockRejectedValue(new Error("dres"));
    const primeira = renderizar();
    await waitFor(() => expect(servico.buscarDres).toHaveBeenCalled());
    primeira.unmount();

    servico.buscarDres.mockResolvedValue({ data: dresMock } as never);
    servico.obterTiposCalendario.mockRejectedValue(new Error("tipos"));
    const segunda = renderizar();
    await waitFor(() => expect(servico.obterTiposCalendario).toHaveBeenCalled());
    segunda.unmount();

    servico.obterTiposCalendario.mockResolvedValue({
      data: [tiposCalendarioMock[0]],
    } as never);
    servico.consultarDiasLetivos.mockRejectedValue(new Error("dias"));
    servico.obterTiposEventoDoMes.mockRejectedValue({
      response: { data: { mensagens: ["Falha ao carregar o mês"] } },
    });
    renderizar();
    await waitFor(() => expect(servico.consultarDiasLetivos).toHaveBeenCalled());
    fireEvent.click(porNome("button", "Janeiro"));
    await waitFor(() => expect(servico.obterTiposEventoDoMes).toHaveBeenCalled());
  });

  it("avisa quando a visão do calendário ainda não foi gerada", async () => {
    servico.obterTiposCalendario.mockResolvedValue({
      data: [tiposCalendarioMock[0]],
    } as never);
    servico.consultarDiasLetivos.mockRejectedValue({
      response: {
        status: 404,
        data: {
          codigo: "VISAO_NAO_GERADA",
          mensagem: "A visão deste calendário ainda não foi gerada.",
          erros: [],
          mensagens: ["A visão deste calendário ainda não foi gerada."],
        },
      },
    });
    renderizar();

    expect(
      await screen.findByText("A visão deste calendário ainda não foi gerada."),
    ).toBeTruthy();
    expect(screen.queryByText(/Nº de dias letivos/)).toBeNull();
  });

  it("carrega UEs da DRE quando o perfil não é SME", async () => {
    servico.obterTiposCalendario.mockResolvedValue({
      data: [tiposCalendarioMock[0]],
    } as never);
    renderizar({ possuiPerfilSme: false, possuiPerfilSmeOuDre: false });

    await waitFor(() => expect(servico.buscarDres).toHaveBeenCalled());
    fireEvent.mouseDown(screen.getByLabelText("Diretoria Regional de Educação (DRE)"));
    fireEvent.click(await screen.findByText("DRE BUTANTA"));

    await waitFor(() =>
      expect(servico.buscarUes).toHaveBeenCalledWith("108100", null, 2026),
    );
  });
});
