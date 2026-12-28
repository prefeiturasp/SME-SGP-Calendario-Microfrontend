import type {
  LocalOcorrenciaValor,
  StatusEventoValor,
  TipoCalendario,
} from "../core/constantes";

export type TipoEvento = {
  id: number;
  descricao: string;
  localOcorrencia: LocalOcorrenciaValor;
};

export type TipoEventoCadastro = TipoEvento & {
  tipoData: number; // EventoTipoData
  letivo: number; // EventoLetivo
};

export type Evento = {
  id: string; // código UUID do evento
  tipoCalendarioId: string; // código UUID do calendário
  nome: string;
  tipoEvento: { id: number; descricao: string };
  dreId: string | null; // null = evento de toda a rede
  ueId: string | null;
  descricaoDreUe?: string;
  status: StatusEventoValor;
  criadoPor: string;
  criadoRF: string;
  criadoEm: string; // ISO
  dataInicio: string; // ISO
  dataFim: string | null; // ISO
  podeAlterarExcluirPorPerfilAbrangencia: boolean;
};

export type Paginado<T> = { items: T[]; totalRegistros: number };

export type FiltroEventos = {
  tipoCalendarioId?: string;
  dreId?: string;
  ueId?: string; // "" = Todas
  ehTodasDres?: boolean;
  ehTodasUes?: boolean;
  tipoEventoId?: string | number;
  nomeEvento?: string;
  dataInicio?: string; // MM-DD-YYYY
  dataFim?: string; // MM-DD-YYYY
};

export type TipoCalendarioDetalhe = TipoCalendario & {
  nome?: string;
  descricaoPeriodo?: string;
};

export type Feriado = { id: string; nome: string };
export type Bimestre = { valor: number; desc: string };

export type EventoDetalhe = {
  id: string;
  nome: string;
  descricao: string;
  tipoCalendarioId: string;
  tipoEventoId: number;
  dreId: string | null;
  ueId: string | null;
  dataInicio: string; // ISO
  dataFim: string | null; // ISO
  letivo: number;
  feriadoId: string | null;
  bimestre: number[];
  status: StatusEventoValor;
  podeAlterar: boolean;
  podeAlterarExcluirPorPerfilAbrangencia: boolean;
  criadoPor: string;
  criadoRF: string;
  criadoEm: string;
  alteradoPor?: string;
  alteradoRF?: string;
  alteradoEm?: string;
  recorrenciaEventos: unknown;
};

export type PayloadEvento = {
  tipoCalendarioId: string;
  dreId: string;
  ueId: string;
  nome: string;
  tipoEventoId: string;
  feriadoId?: string;
  bimestre?: string[];
  dataInicio: Date;
  dataFim: Date | null;
  letivo: number;
  descricao?: string;
  recorrenciaEventos: unknown;
  tiposCalendarioParaCopiar: { tipoCalendarioId: string; nomeCalendario: string }[];
  AlterarARecorrenciaCompleta?: boolean;
  DataConfirmada?: boolean;
};

export type MensagemSalvar = { mensagem: string; sucesso: boolean };
