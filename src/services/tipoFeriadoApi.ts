import type { AxiosRequestConfig } from "axios";
import { getCalendarioApiUrl } from "../config";
import { deleteSgp, getSgp, postSgp, putSgp } from "../core/servico/apiSgp";
import {
  DESCRICOES_ABRANGENCIA,
  DESCRICOES_TIPO,
  criarRecusaComCodigo,
} from "../core/tipoFeriado";
import type {
  AbrangenciaFeriado,
  DadosTipoFeriado,
  FonteTiposFeriado,
  TipoFeriado,
  TipoFeriadoDetalhe,
} from "../core/tipoFeriado";

type ClienteHttp = {
  get: <T>(url: string, config?: AxiosRequestConfig) => Promise<{ data: T }>;
  post: <T>(url: string, dados?: unknown, config?: AxiosRequestConfig) => Promise<{ data: T }>;
  put: <T>(url: string, dados?: unknown, config?: AxiosRequestConfig) => Promise<{ data: T }>;
  delete: (url: string, config?: AxiosRequestConfig) => Promise<unknown>;
};

type ResumoApi = {
  codigo_uuid: string;
  nome: string;
  abrangencia: AbrangenciaFeriado;
  tipo: TipoFeriado;
};
type PaginaApi = { itens: ResumoApi[]; total_itens: number };
type DetalheApi = ResumoApi & {
  data_feriado: string;
  ativo: boolean;
  possui_eventos: boolean;
  criado_em: string;
  criado_por: string | null;
  criado_rf: string | null;
  alterado_em: string | null;
  alterado_por: string | null;
  alterado_rf: string | null;
};
type ErroApi = { codigo?: string; mensagens?: string[] };
type FalhaHttp = { response?: { status: number; data?: ErroApi } };

const RECURSO = "/calendarios/tipos-feriado";
const TAMANHO_DATA_HORA = "AAAA-MM-DDTHH:mm:ss".length;

const horaSemFuso = (valor: string | null) => valor?.slice(0, TAMANHO_DATA_HORA) || undefined;

const paraDetalhe = (dados: DetalheApi): TipoFeriadoDetalhe => ({
  id: dados.codigo_uuid,
  nome: dados.nome,
  abrangencia: dados.abrangencia,
  tipo: dados.tipo,
  dataFeriado: dados.data_feriado,
  ativo: dados.ativo,
  possuiEventos: dados.possui_eventos,
  criadoEm: horaSemFuso(dados.criado_em),
  criadoPor: dados.criado_por ?? undefined,
  criadoRf: dados.criado_rf ?? undefined,
  alteradoEm: horaSemFuso(dados.alterado_em),
  alteradoPor: dados.alterado_por ?? undefined,
  alteradoRf: dados.alterado_rf ?? undefined,
});

const paraCorpo = (dados: DadosTipoFeriado) => ({
  nome: dados.nome,
  abrangencia: dados.abrangencia,
  tipo: dados.tipo,
  data_feriado: dados.dataFeriado,
  ativo: dados.ativo,
});

const traduzirErro = (falha: unknown): never => {
  const resposta = (falha as FalhaHttp | undefined)?.response;
  if (!resposta) throw falha;
  throw criarRecusaComCodigo(
    resposta.status,
    resposta.data?.codigo,
    resposta.data?.mensagens ?? []
  );
};

export const criarFonteApiTiposFeriado = (cliente: ClienteHttp): FonteTiposFeriado => ({
  listar: async (consulta) => {
    try {
      const { data } = await cliente.get<PaginaApi>(RECURSO, {
        params: {
          pagina_atual: consulta.pagina,
          tamanho_pagina: consulta.tamanhoPagina,
          nome: consulta.nome.trim() || undefined,
          abrangencia: consulta.abrangencia || undefined,
          tipo: consulta.tipo || undefined,
        },
      });
      return {
        total: data.total_itens,
        itens: data.itens.map((item) => ({
          id: item.codigo_uuid,
          nome: item.nome,
          descricaoAbrangencia: DESCRICOES_ABRANGENCIA[item.abrangencia],
          descricaoTipo: DESCRICOES_TIPO[item.tipo],
        })),
      };
    } catch (error_) {
      return traduzirErro(error_);
    }
  },
  obter: async (id) => {
    try {
      return paraDetalhe((await cliente.get<DetalheApi>(`${RECURSO}/${id}`)).data);
    } catch (error_) {
      return traduzirErro(error_);
    }
  },
  cadastrar: async (dados) => {
    try {
      return paraDetalhe((await cliente.post<DetalheApi>(RECURSO, paraCorpo(dados))).data);
    } catch (error_) {
      return traduzirErro(error_);
    }
  },
  alterar: async (id, dados) => {
    try {
      return paraDetalhe((await cliente.put<DetalheApi>(`${RECURSO}/${id}`, paraCorpo(dados))).data);
    } catch (error_) {
      return traduzirErro(error_);
    }
  },
  excluir: async (ids) => {
    try {
      if (ids.length === 1) await cliente.delete(`${RECURSO}/${ids[0]}`);
      else await cliente.delete(`${RECURSO}/excluir`, { data: { codigos_uuid: ids } });
    } catch (error_) {
      traduzirErro(error_);
    }
  },
});

const comBaseDoCalendario = (config?: AxiosRequestConfig) => ({
  ...config,
  baseURL: getCalendarioApiUrl(),
});

const clienteCalendario: ClienteHttp = {
  get: <T>(url: string, config?: AxiosRequestConfig) => getSgp<T>(url, comBaseDoCalendario(config)),
  post: <T>(url: string, dados?: unknown, config?: AxiosRequestConfig) =>
    postSgp<T>(url, dados, comBaseDoCalendario(config)),
  put: <T>(url: string, dados?: unknown, config?: AxiosRequestConfig) =>
    putSgp<T>(url, dados, comBaseDoCalendario(config)),
  delete: (url, config) => deleteSgp(url, config?.data, comBaseDoCalendario(config)),
};

export const tipoFeriadoApi = criarFonteApiTiposFeriado(clienteCalendario);
