import { afterEach, describe, expect, it, vi } from "vitest";
import * as apiSgp from "../core/servico/apiSgp";
import { abrangenciaService } from "./abrangenciaService";
import { calendarioEscolarService } from "./calendarioEscolarService";

const filtros = {
  tipoCalendarioSelecionado: 1,
  eventoSme: true,
  dreSelecionada: "108100",
  unidadeEscolarSelecionada: "019530",
  anoLetivo: 2026,
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("calendarioEscolarService", () => {
  it("consulta DREs e UEs na API do SGP sem histórico", async () => {
    const dres = vi.spyOn(abrangenciaService, "buscarDres").mockResolvedValue({} as never);
    const ues = vi.spyOn(abrangenciaService, "buscarUes").mockResolvedValue({} as never);

    await calendarioEscolarService.buscarDres();
    await calendarioEscolarService.buscarUes("108100", 5, 2026);

    expect(dres).toHaveBeenCalledWith(false);
    expect(ues).toHaveBeenCalledWith("108100", 5, false, 2026);
  });

  it("busca tipos de calendário, dias letivos e impressão nos endpoints atuais", async () => {
    const get = vi.spyOn(apiSgp, "getSgp").mockResolvedValue({ data: [] } as never);
    const post = vi.spyOn(apiSgp, "postSgp").mockResolvedValue({ data: {} } as never);

    await calendarioEscolarService.obterTiposCalendario("inf");
    await calendarioEscolarService.consultarDiasLetivos({
      tipoCalendarioId: 1,
      dreId: "-99",
      ueId: "-99",
    });
    await calendarioEscolarService.imprimir({
      DreCodigo: "-99",
      UeCodigo: "-99",
      TipoCalendarioId: 1,
      EhSME: true,
    });

    expect(get).toHaveBeenCalledWith(
      "/v1/calendarios/tipos/anos-letivos?descricao=inf",
    );
    expect(post).toHaveBeenCalledWith("/v1/calendarios/dias-letivos", {
      tipoCalendarioId: 1,
      dreId: "-99",
      ueId: "-99",
    });
    expect(post).toHaveBeenCalledWith("/v1/relatorios/calendarios/impressao", {
      DreCodigo: "-99",
      UeCodigo: "-99",
      TipoCalendarioId: 1,
      EhSME: true,
    });
  });

  it("consulta tipos e eventos do dia omitindo DRE e UE quando o filtro é Todas", async () => {
    const get = vi.spyOn(apiSgp, "getSgp").mockResolvedValue({ data: [] } as never);

    await calendarioEscolarService.obterTiposEventoDoMes(1, filtros);
    await calendarioEscolarService.obterEventosDoDia(1, 2, filtros);
    await calendarioEscolarService.obterTiposEventoDoMes(1, {
      ...filtros,
      dreSelecionada: "-99",
      unidadeEscolarSelecionada: "-99",
    });
    await calendarioEscolarService.obterEventosDoDia(1, 2, {
      ...filtros,
      dreSelecionada: "-99",
      unidadeEscolarSelecionada: "-99",
    });

    expect(get).toHaveBeenNthCalledWith(
      1,
      "/v1/calendarios/eventos/meses/1/tipos",
      {
        params: {
          EhEventoSme: true,
          DreId: "108100",
          IdTipoCalendario: 1,
          UeId: "019530",
        },
      },
    );
    expect(get).toHaveBeenNthCalledWith(
      2,
      "/v1/calendarios/eventos/meses/1/dias/2",
      {
        params: {
          EhEventoSme: true,
          idTipoCalendario: 1,
          anoLetivo: 2026,
          DreId: "108100",
          UeId: "019530",
        },
      },
    );
    expect(get).toHaveBeenNthCalledWith(
      3,
      "/v1/calendarios/eventos/meses/1/tipos",
      {
        params: {
          EhEventoSme: true,
          IdTipoCalendario: 1,
        },
      },
    );
    expect(get).toHaveBeenNthCalledWith(
      4,
      "/v1/calendarios/eventos/meses/1/dias/2",
      {
        params: {
          EhEventoSme: true,
          idTipoCalendario: 1,
          anoLetivo: 2026,
        },
      },
    );
  });
});
