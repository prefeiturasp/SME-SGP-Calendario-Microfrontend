import type { TipoCalendario } from "./constantes";
import type { Abrangencia } from "./regras/reabertura";

export type RespostaFonte<T> = { data: T; status: number };

export const MENSAGENS_REABERTURA = {
  cadastrada: "Reabertura de Fechamento cadastrada com sucesso.",
  alterada: "Reabertura de Fechamento alterada com sucesso.",
  excluida: "Exclusão efetuada com sucesso.",
} as const;

export type ReaberturaDetalhe = {
  id: number | string;
  tipoCalendarioId: number | string;
  dreCodigo?: string;
  ueCodigo?: string;
  dataInicio: string;
  dataFim: string;
  descricao: string;
  bimestres: boolean[];
  aplicacao?: number;
  aprovadoEm?: string;
  aprovadoPor?: string;
  criadoPor?: string;
  criadoRf?: string;
  criadoEm?: string;
  alteradoPor?: string;
  alteradoRf?: string;
  alteradoEm?: string;
};

export type ListaReabertura = {
  items: ReaberturaDetalhe[];
  totalRegistros: number;
};

export type CadastroReabertura = {
  id?: string | number;
  tipoCalendarioId?: number | string;
  dreCodigo: string;
  ueCodigo: string;
  descricao: string;
  inicio: Date | null;
  fim: Date | null;
  bimestres: number[];
};

export type FonteFechamentoReabertura = {
  listarCalendarios: (
    descricao?: string
  ) => Promise<RespostaFonte<TipoCalendario[]>>;
  listarDres: () => Promise<RespostaFonte<Abrangencia[]>>;
  listarUes: (
    dreCodigo: string,
    tipoCalendario: TipoCalendario
  ) => Promise<RespostaFonte<Abrangencia[]>>;
  listar: (
    pagina: number,
    registros: number,
    filtro: Record<string, unknown>
  ) => Promise<RespostaFonte<ListaReabertura>>;
  obterPorId: (
    id: string | number
  ) => Promise<RespostaFonte<ReaberturaDetalhe>>;
  salvar: (dados: CadastroReabertura) => Promise<RespostaFonte<string>>;
  deletar: (
    ids: Array<string | number>
  ) => Promise<RespostaFonte<string>>;
};
