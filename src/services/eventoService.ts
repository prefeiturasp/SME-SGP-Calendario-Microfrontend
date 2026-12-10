import { getCalendarioApiUrlOuProxy } from "../config";
import { normalizarErroApi } from "../core/erroApi";
import { deleteSgp, getSgp, postSgp, putSgp } from "../core/servico/apiSgp";
import type { FiltroEventos, MensagemSalvar, PayloadEvento } from "../types/eventos";
import { abrangenciaService } from "./abrangenciaService";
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

const api = () => ({ baseURL: getCalendarioApiUrlOuProxy() });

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

export const eventoService = {
  obterTiposCalendario: (descricao = "") =>
    calendarioService.obterTiposCalendarioAutoComplete(descricao),
  obterTipoCalendarioPorId: (id: number | string) => calendarioService.obterTipoCalendario(id),
  obterTiposCalendarioPorAno: async (ano: number) => {
    const { data } = await calendarioService.obterTiposCalendarioAutoComplete("");
    return { data: data.filter((calendario) => calendario.anoLetivo === ano) };
  },

  // DRE e UE vêm da abrangência do usuário no SGP.
  buscarDres: (consideraHistorico = false) => abrangenciaService.buscarDres(consideraHistorico),
  buscarUes: (dre: string, consideraHistorico = false) =>
    abrangenciaService.buscarUes(dre, null, consideraHistorico),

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
