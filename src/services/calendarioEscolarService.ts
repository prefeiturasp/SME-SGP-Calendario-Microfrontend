import { getCalendarioApiUrl } from "../config";
import {
  codigoDoFiltro,
  type DiasLetivos,
  type EventoDoDia,
  type FiltrosCalendarioEscolar,
  type TipoCalendarioAutocomplete,
  type TipoEventoDoDia,
} from "../core/calendarioEscolar";
import { normalizarErroApi } from "../core/erroApi";
import { getSgp, postSgp } from "../core/servico/apiSgp";

const TAMANHO_PAGINA = 100;

const apiCalendario = () => ({ baseURL: getCalendarioApiUrl() });

const dreDoFiltro = (filtros: FiltrosCalendarioEscolar) =>
  codigoDoFiltro(filtros.dreSelecionada);

const ueDoFiltro = (filtros: FiltrosCalendarioEscolar) =>
  codigoDoFiltro(filtros.unidadeEscolarSelecionada);

const comErroNormalizado = async <T>(chamada: () => Promise<T>) => {
  try {
    return await chamada();
  } catch (falha) {
    throw normalizarErroApi(falha);
  }
};

type AbrangenciaApi = {
  codigo?: string;
  nome?: string;
  abreviacao?: string;
};

type CalendarioAbrangenciaApi = {
  codigo_uuid?: string;
  nome?: string;
  ano_letivo?: number;
  modalidade?: number | string | null;
};

type PaginaCalendariosApi = {
  itens?: CalendarioAbrangenciaApi[];
  total_itens?: number;
};

type DiasLetivosApi = {
  dias?: number;
  esta_abaixo_permitido?: boolean;
};

type TipoEventoDoDiaApi = {
  dia: number;
  tipos_evento?: unknown[];
};

type EventoDoDiaApi = {
  tipo_evento?: string;
  nome?: string;
  data_inicio?: string;
  data_fim?: string;
  dre_nome?: string | null;
  ue_nome?: string | null;
  descricao?: string | null;
};

const modalidadeNumerica = (modalidade?: number | string | null) =>
  typeof modalidade === "number" ? modalidade : undefined;

const mapearCalendario = (
  item: CalendarioAbrangenciaApi,
): TipoCalendarioAutocomplete => ({
  id: item.codigo_uuid ?? "",
  descricao: item.nome ?? "",
  anoLetivo: item.ano_letivo,
  modalidade: modalidadeNumerica(item.modalidade),
});

const mapearDiasLetivos = (dados?: DiasLetivosApi): DiasLetivos => ({
  dias: dados?.dias,
  estaAbaixoPermitido: dados?.esta_abaixo_permitido,
});

const mapearTipoEventoDoDia = (item: TipoEventoDoDiaApi): TipoEventoDoDia => ({
  dia: item.dia,
  tiposEvento: item.tipos_evento ?? [],
});

const mapearEventoDoDia = (item: EventoDoDiaApi): EventoDoDia => ({
  tipoEvento: item.tipo_evento,
  nome: item.nome,
  dataInicio: item.data_inicio,
  dataFim: item.data_fim,
  dreNome: item.dre_nome ?? undefined,
  ueNome: item.ue_nome ?? undefined,
  descricao: item.descricao ?? undefined,
});

const filtrosDoEvento = (filtros: FiltrosCalendarioEscolar) => {
  const dreCodigo = dreDoFiltro(filtros);
  const ueCodigo = ueDoFiltro(filtros);
  return {
    evento_sme: filtros.eventoSme,
    tipo_calendario_uuid: filtros.tipoCalendarioSelecionado,
    ...(dreCodigo ? { dre_codigo: dreCodigo } : {}),
    ...(ueCodigo ? { ue_codigo: ueCodigo } : {}),
  };
};

const buscarPaginaCalendarios = (nome: string, paginaAtual: number) =>
  getSgp<PaginaCalendariosApi>("/abrangencia/calendarios", {
    ...apiCalendario(),
    params: {
      pagina_atual: paginaAtual,
      tamanho_pagina: TAMANHO_PAGINA,
      ...(nome ? { nome } : {}),
    },
  });

export const calendarioEscolarService = {
  buscarDres: () =>
    comErroNormalizado(() =>
      getSgp<AbrangenciaApi[]>("/abrangencia/dres", {
        ...apiCalendario(),
        params: { considera_historico: false },
      }),
    ),
  buscarUes: (dreId: string, modalidade?: number | null, anoLetivo?: number) =>
    comErroNormalizado(() =>
      getSgp<AbrangenciaApi[]>(`/abrangencia/dres/${dreId}/ues`, {
        ...apiCalendario(),
        params: {
          considera_historico: false,
          ...(typeof modalidade === "number" ? { modalidade } : {}),
          ...(anoLetivo ? { ano_letivo: anoLetivo } : {}),
        },
      }),
    ),
  obterTiposCalendario: (nome = "") =>
    comErroNormalizado(async () => {
      const itens: CalendarioAbrangenciaApi[] = [];
      let paginaAtual = 1;
      let totalItens = 0;

      do {
        const { data } = await buscarPaginaCalendarios(nome, paginaAtual);
        const pagina = Array.isArray(data?.itens) ? data.itens : [];
        itens.push(...pagina);
        totalItens = data?.total_itens ?? itens.length;
        paginaAtual = paginaAtual + 1;
        if (!pagina.length) break;
      } while (itens.length < totalItens);

      return { data: itens.map(mapearCalendario).filter((item) => item.id) };
    }),
  consultarDiasLetivos: (payload: {
    tipoCalendarioId?: string | number;
    dreId?: string;
    ueId?: string;
  }) =>
    comErroNormalizado(async () => {
      const dreCodigo = codigoDoFiltro(payload.dreId);
      const ueCodigo = codigoDoFiltro(payload.ueId);
      const resposta = await getSgp<DiasLetivosApi>(
        `/calendarios/tipos/${payload.tipoCalendarioId}/dias-letivos`,
        {
          ...apiCalendario(),
          params: {
            ...(dreCodigo ? { dre_codigo: dreCodigo } : {}),
            ...(ueCodigo ? { ue_codigo: ueCodigo } : {}),
          },
        },
      );
      return { ...resposta, data: mapearDiasLetivos(resposta.data) };
    }),
  obterTiposEventoDoMes: (mes: number, filtros: FiltrosCalendarioEscolar) =>
    comErroNormalizado(async () => {
      const resposta = await getSgp<TipoEventoDoDiaApi[]>(
        `/eventos/meses/${mes}/tipos/`,
        {
          ...apiCalendario(),
          params: filtrosDoEvento(filtros),
        },
      );
      const lista = Array.isArray(resposta.data) ? resposta.data : [];
      return { ...resposta, data: lista.map(mapearTipoEventoDoDia) };
    }),
  obterEventosDoDia: (
    mes: number,
    dia: number,
    filtros: FiltrosCalendarioEscolar,
  ) =>
    comErroNormalizado(async () => {
      const resposta = await getSgp<EventoDoDiaApi[]>(
        `/eventos/meses/${mes}/dias/${dia}/`,
        {
          ...apiCalendario(),
          params: filtrosDoEvento(filtros),
        },
      );
      const lista = Array.isArray(resposta.data) ? resposta.data : [];
      return { ...resposta, data: lista.map(mapearEventoDoDia) };
    }),
  imprimir: (payload: {
    DreCodigo?: string;
    UeCodigo?: string;
    TipoCalendarioId?: string | number;
    EhSME: boolean;
  }) => postSgp("/v1/relatorios/calendarios/impressao", payload),
};
