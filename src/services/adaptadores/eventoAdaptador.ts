import dayjs from "dayjs";
import { OPCAO_TODOS, type LocalOcorrenciaValor, type StatusEventoValor } from "../../core/constantes";
import type {
  Bimestre,
  Evento,
  EventoDetalhe,
  Feriado,
  FiltroEventos,
  Paginado,
  PayloadEvento,
  TipoEvento,
  TipoEventoCadastro,
} from "../../types/eventos";

export type PaginaApi<T> = {
  itens: T[];
  total_itens: number;
  pagina_atual: number;
  tamanho_pagina: number;
};

export type ItemEventoApi = {
  codigo_uuid: string;
  tipo_calendario_uuid: string;
  nome: string;
  tipo_evento: { id: number; descricao: string };
  dre_id: string | null;
  ue_id: string | null;
  descricao_dre_ue?: string | null;
  status: number;
  criado_por: string | null;
  criado_rf: string | null;
  criado_em: string;
  data_inicio: string;
  data_fim: string | null;
  pode_alterar_excluir_por_perfil_abrangencia: boolean;
};

export type DetalheEventoApi = {
  codigo_uuid: string;
  nome: string;
  descricao: string | null;
  tipo_calendario_uuid: string;
  tipo_evento_id: number;
  dre_id: string | null;
  ue_id: string | null;
  data_inicio: string;
  data_fim: string | null;
  letivo: number;
  feriado_uuid: string | null;
  bimestre: number[] | null;
  status: number;
  pode_alterar: boolean;
  pode_alterar_excluir_por_perfil_abrangencia: boolean;
  recorrencia_eventos: unknown;
  criado_em: string;
  criado_por: string | null;
  criado_rf: string | null;
  alterado_em: string | null;
  alterado_por: string | null;
  alterado_rf: string | null;
};

export type TipoEventoApi = {
  id: number;
  descricao: string;
  local_ocorrencia: number;
  tipo_data: number;
  letivo: number;
  ativo: boolean;
};

export type FeriadoApi = { codigo_uuid: string; nome: string };

type RecorrenciaFormulario = {
  dataInicio?: unknown;
  dataFim?: unknown;
  padrao?: string | number;
  padraoRecorrenciaMensal?: string | number | null;
  diaDeOcorrencia?: number | null;
  diasDaSemana?: Array<string | number>;
  repeteACada?: number;
};

const TAMANHO_DATA_HORA = "AAAA-MM-DDTHH:mm:ss".length;

const dia = (valor: string | null | undefined) => (valor ? `${valor.slice(0, 10)}T00:00:00` : null);
const horaSemFuso = (valor: string | null | undefined) =>
  valor ? valor.slice(0, TAMANHO_DATA_HORA) : undefined;
const paraAAAAMMDD = (valor: unknown) =>
  valor ? dayjs(valor as string | Date).format("YYYY-MM-DD") : null;
const deMMDDYYYY = (valor?: string) => {
  if (!valor) return undefined;
  const [mes, diaDoMes, ano] = valor.split("-");
  return `${ano}-${mes}-${diaDoMes}`;
};
const semTodos = (valor?: string | null) => (!valor || valor === OPCAO_TODOS ? undefined : valor);
const comoNumero = (valor: unknown) =>
  valor === null || valor === undefined || valor === "" ? null : Number(valor);

export const paraQueryListagem = (pagina: number, registros: number, filtro: FiltroEventos) => ({
  pagina_atual: pagina,
  tamanho_pagina: registros,
  tipo_calendario_uuid: filtro.tipoCalendarioId,
  dre_id: filtro.ehTodasDres ? undefined : semTodos(filtro.dreId),
  ue_id: filtro.ehTodasUes ? undefined : semTodos(filtro.ueId),
  tipo_evento_id: filtro.tipoEventoId || undefined,
  nome_evento: filtro.nomeEvento?.trim() || undefined,
  data_inicio: deMMDDYYYY(filtro.dataInicio),
  data_fim: deMMDDYYYY(filtro.dataFim),
});

export const deItemLista = (item: ItemEventoApi): Evento => ({
  id: item.codigo_uuid,
  tipoCalendarioId: item.tipo_calendario_uuid,
  nome: item.nome,
  tipoEvento: item.tipo_evento,
  dreId: item.dre_id,
  ueId: item.ue_id,
  descricaoDreUe: item.descricao_dre_ue ?? undefined,
  status: item.status as StatusEventoValor,
  criadoPor: item.criado_por ?? "",
  criadoRF: item.criado_rf ?? "",
  criadoEm: horaSemFuso(item.criado_em) ?? "",
  dataInicio: dia(item.data_inicio) ?? "",
  dataFim: dia(item.data_fim),
  podeAlterarExcluirPorPerfilAbrangencia: item.pode_alterar_excluir_por_perfil_abrangencia,
});

export const deListagem = (dados: PaginaApi<ItemEventoApi>): Paginado<Evento> => ({
  items: dados.itens.map(deItemLista),
  totalRegistros: dados.total_itens,
});

export const deDetalhe = (dados: DetalheEventoApi): EventoDetalhe => ({
  id: dados.codigo_uuid,
  nome: dados.nome,
  descricao: dados.descricao ?? "",
  tipoCalendarioId: dados.tipo_calendario_uuid,
  tipoEventoId: dados.tipo_evento_id,
  dreId: dados.dre_id,
  ueId: dados.ue_id,
  dataInicio: dia(dados.data_inicio) ?? "",
  dataFim: dia(dados.data_fim),
  letivo: dados.letivo,
  feriadoId: dados.feriado_uuid,
  bimestre: dados.bimestre ?? [],
  status: dados.status as StatusEventoValor,
  podeAlterar: dados.pode_alterar,
  podeAlterarExcluirPorPerfilAbrangencia: dados.pode_alterar_excluir_por_perfil_abrangencia,
  criadoPor: dados.criado_por ?? "",
  criadoRF: dados.criado_rf ?? "",
  criadoEm: horaSemFuso(dados.criado_em) ?? "",
  alteradoPor: dados.alterado_por ?? undefined,
  alteradoRF: dados.alterado_rf ?? undefined,
  alteradoEm: horaSemFuso(dados.alterado_em),
  recorrenciaEventos: dados.recorrencia_eventos,
});

export const paraRecorrencia = (recorrencia: unknown) => {
  if (!recorrencia) return null;
  const r = recorrencia as RecorrenciaFormulario;
  return {
    data_inicio: paraAAAAMMDD(r.dataInicio),
    data_fim: paraAAAAMMDD(r.dataFim),
    padrao: Number(r.padrao),
    padrao_recorrencia_mensal: comoNumero(r.padraoRecorrenciaMensal),
    dia_de_ocorrencia: r.diaDeOcorrencia ? Number(r.diaDeOcorrencia) : null,
    dias_da_semana: (r.diasDaSemana ?? []).map(Number),
    repete_a_cada: Number(r.repeteACada ?? 1),
  };
};

export const paraCorpo = (payload: PayloadEvento) => ({
  tipo_calendario_uuid: payload.tipoCalendarioId,
  tipo_evento_id: Number(payload.tipoEventoId),
  nome: payload.nome,
  descricao: payload.descricao || null,
  data_inicio: paraAAAAMMDD(payload.dataInicio),
  data_fim: paraAAAAMMDD(payload.dataFim),
  letivo: payload.letivo,
  feriado_uuid: payload.feriadoId || null,
  dre_id: semTodos(payload.dreId) ?? null,
  ue_id: semTodos(payload.ueId) ?? null,
  bimestre: (payload.bimestre ?? []).map(Number),
  data_confirmada: !!payload.DataConfirmada,
  alterar_a_recorrencia_completa: !!payload.AlterarARecorrenciaCompleta,
  recorrencia_eventos: paraRecorrencia(payload.recorrenciaEventos),
  tipos_calendario_para_copiar: payload.tiposCalendarioParaCopiar.map((calendario) => ({
    tipo_calendario_uuid: calendario.tipoCalendarioId,
    nome_calendario: calendario.nomeCalendario,
  })),
});

export const deTipoEvento = (tipo: TipoEventoApi): TipoEvento => ({
  id: tipo.id,
  descricao: tipo.descricao,
  localOcorrencia: tipo.local_ocorrencia as LocalOcorrenciaValor,
});

export const deTipoEventoCadastro = (tipo: TipoEventoApi): TipoEventoCadastro => ({
  ...deTipoEvento(tipo),
  tipoData: tipo.tipo_data,
  letivo: tipo.letivo,
});

export const deFeriado = (feriado: FeriadoApi): Feriado => ({
  id: feriado.codigo_uuid,
  nome: feriado.nome,
});

export const bimestresAte = (quantidade: number): Bimestre[] =>
  Array.from({ length: quantidade }, (_, indice) => ({
    valor: indice + 1,
    desc: `${indice + 1}º Bimestre`,
  }));
