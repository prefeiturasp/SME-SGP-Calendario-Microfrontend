import {
  codigoDoFiltro,
  type DiasLetivos,
  type EventoDoDia,
  type FiltrosCalendarioEscolar,
  type TipoCalendarioAutocomplete,
  type TipoEventoDoDia,
} from "../core/calendarioEscolar";
import { getSgp, postSgp } from "../core/servico/apiSgp";
import { abrangenciaService } from "./abrangenciaService";

const dreDoFiltro = (filtros: FiltrosCalendarioEscolar) =>
  codigoDoFiltro(filtros.dreSelecionada);

const ueDoFiltro = (filtros: FiltrosCalendarioEscolar) =>
  codigoDoFiltro(filtros.unidadeEscolarSelecionada);

export const calendarioEscolarService = {
  buscarDres: () => abrangenciaService.buscarDres(false),
  buscarUes: (dreId: string, modalidade?: number | null, anoLetivo?: number) =>
    abrangenciaService.buscarUes(dreId, modalidade, false, anoLetivo),
  obterTiposCalendario: (descricao = "") =>
    getSgp<TipoCalendarioAutocomplete[]>(
      `/v1/calendarios/tipos/anos-letivos?descricao=${encodeURIComponent(descricao)}`,
    ),
  consultarDiasLetivos: (payload: {
    tipoCalendarioId?: string | number;
    dreId?: string;
    ueId?: string;
  }) => postSgp<DiasLetivos>("/v1/calendarios/dias-letivos", payload),
  obterTiposEventoDoMes: (mes: number, filtros: FiltrosCalendarioEscolar) => {
    const dreId = dreDoFiltro(filtros);
    const ueId = ueDoFiltro(filtros);
    return getSgp<TipoEventoDoDia[]>(`/v1/calendarios/eventos/meses/${mes}/tipos`, {
      params: {
        EhEventoSme: filtros.eventoSme,
        ...(dreId ? { DreId: dreId } : {}),
        ...(filtros.tipoCalendarioSelecionado
          ? { IdTipoCalendario: filtros.tipoCalendarioSelecionado }
          : {}),
        ...(ueId ? { UeId: ueId } : {}),
      },
    });
  },
  obterEventosDoDia: (
    mes: number,
    dia: number,
    filtros: FiltrosCalendarioEscolar,
  ) => {
    const dreId = dreDoFiltro(filtros);
    const ueId = ueDoFiltro(filtros);
    return getSgp<EventoDoDia[]>(`/v1/calendarios/eventos/meses/${mes}/dias/${dia}`, {
      params: {
        EhEventoSme: filtros.eventoSme,
        idTipoCalendario: filtros.tipoCalendarioSelecionado,
        anoLetivo: filtros.anoLetivo,
        ...(dreId ? { DreId: dreId } : {}),
        ...(ueId ? { UeId: ueId } : {}),
      },
    });
  },
  imprimir: (payload: {
    DreCodigo?: string;
    UeCodigo?: string;
    TipoCalendarioId?: string | number;
    EhSME: boolean;
  }) => postSgp("/v1/relatorios/calendarios/impressao", payload),
};
