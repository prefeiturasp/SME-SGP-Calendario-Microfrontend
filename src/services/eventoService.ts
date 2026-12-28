import { getCalendarioApiUrl } from "../config";
import type { TipoCalendario } from "../core/constantes";
import { normalizarErroApi } from "../core/erroApi";
import { mesclarAbrangencias, type Abrangencia } from "../core/regras/reabertura";
import { deleteSgp, getSgp, postSgp, putSgp } from "../core/servico/apiSgp";
import type { FiltroEventos, MensagemSalvar, PayloadEvento } from "../types/eventos";
import { abrangenciaApi } from "./abrangenciaApi";
import {
  bimestresAte,
  deDetalhe,
  deFeriado,
  deListagem,
  deTipoEvento,
  deTipoEventoCadastro,
  paraCorpo,
  paraQueryListagem,
  type DetalheEventoApi,
  type FeriadoApi,
  type ItemEventoApi,
  type PaginaApi,
  type TipoEventoApi,
} from "./adaptadores/eventoAdaptador";
import { calendarioService } from "./calendarioService";

const EVENTOS = "/eventos";
const TIPOS_EVENTO = "/eventos/tipos-de-evento/";
const FERIADOS = "/calendarios/tipos-feriado";
const TAMANHO_MAXIMO_PAGINA = 100;

const api = () => ({ baseURL: getCalendarioApiUrl() });

const comErroNormalizado = async <T>(chamada: () => Promise<T>) => {
  try {
    return await chamada();
  } catch (error_) {
    throw normalizarErroApi(error_);
  }
};

const todasAsPaginas = async <T>(rota: string, params: Record<string, unknown> = {}) => {
  const itens: T[] = [];
  let pagina = 1;
  let total = 0;
  do {
    const { data } = await getSgp<PaginaApi<T>>(rota, {
      ...api(),
      params: { ...params, pagina_atual: pagina, tamanho_pagina: TAMANHO_MAXIMO_PAGINA },
    });
    itens.push(...data.itens);
    total = data.total_itens;
    pagina += 1;
    if (!data.itens.length) break;
  } while (itens.length < total);
  return itens;
};

const tiposEventoAtivos = () =>
  comErroNormalizado(async () =>
    (await todasAsPaginas<TipoEventoApi>(TIPOS_EVENTO)).filter((tipo) => tipo.ativo),
  );

// Com histórico, os vínculos atuais e os históricos vêm juntos.
const listarAbrangencias = (
  consideraHistorico: boolean,
  listar: (historico: boolean) => Promise<{ data: Abrangencia[] }>,
) =>
  comErroNormalizado(async () => {
    const [atuais, historicas] = await Promise.all([
      listar(false),
      consideraHistorico ? listar(true) : Promise.resolve(undefined),
    ]);
    return { data: mesclarAbrangencias(atuais.data, historicas?.data) };
  });

export const eventoService = {
  obterTiposCalendario: (descricao = "") =>
    calendarioService.obterCalendariosDaAbrangencia(descricao),
  obterTipoCalendarioPorId: (id: number | string) => calendarioService.obterTipoCalendario(id),
  obterTiposCalendarioPorAno: async (ano: number) => {
    const { data } = await calendarioService.obterCalendariosDaAbrangencia("");
    return { data: data.filter((calendario) => calendario.anoLetivo === ano) };
  },

  buscarDres: (consideraHistorico = false) =>
    listarAbrangencias(consideraHistorico, abrangenciaApi.listarDres),
  buscarUes: (
    dre: string,
    calendario?: Pick<TipoCalendario, "anoLetivo" | "modalidadeLegada">,
    consideraHistorico = false,
  ) => {
    const modalidade = calendarioService.converterModalidade(calendario?.modalidadeLegada);
    return listarAbrangencias(consideraHistorico, (historico) =>
      abrangenciaApi.listarUes(dre, modalidade, historico, calendario?.anoLetivo),
    );
  },

  obterTiposEvento: async () => ({
    data: { items: (await tiposEventoAtivos()).map(deTipoEvento) },
  }),
  obterTiposEventoCadastro: async () => ({
    data: { items: (await tiposEventoAtivos()).map(deTipoEventoCadastro) },
  }),

  listar: (pagina: number, registros: number, filtro: FiltroEventos) =>
    comErroNormalizado(async () => {
      const resposta = await getSgp<PaginaApi<ItemEventoApi>>(`${EVENTOS}/`, {
        ...api(),
        params: paraQueryListagem(pagina, registros, filtro),
      });
      return { status: resposta.status, data: deListagem(resposta.data) };
    }),
  obterPorId: (id: string) =>
    comErroNormalizado(async () => {
      const resposta = await getSgp<DetalheEventoApi>(`${EVENTOS}/${id}/`, api());
      return { status: resposta.status, data: deDetalhe(resposta.data) };
    }),
  salvar: (id: string | number, payload: PayloadEvento) =>
    comErroNormalizado(() =>
      id
        ? putSgp<MensagemSalvar[]>(`${EVENTOS}/${id}/`, paraCorpo(payload), api())
        : postSgp<MensagemSalvar[]>(`${EVENTOS}/`, paraCorpo(payload), api()),
    ),
  deletar: (ids: string[]) =>
    comErroNormalizado(() =>
      deleteSgp<MensagemSalvar[]>(`${EVENTOS}/`, { codigos_uuid: ids }, api()),
    ),

  obterFeriados: async () => ({
    data: (await comErroNormalizado(() => todasAsPaginas<FeriadoApi>(FERIADOS))).map(deFeriado),
  }),
  obterBimestres: (tipoCalendarioId: string) =>
    comErroNormalizado(async () => {
      const { data } = await getSgp<{ quantidade_bimestres: number }>(
        `/bimestres/calendarios/${tipoCalendarioId}`,
        api(),
      );
      return { data: bimestresAte(data.quantidade_bimestres) };
    }),
};
