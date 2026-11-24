import type { TipoCalendario } from "./constantes";
import type { Abrangencia } from "./regras/reabertura";

// Mesmo formato da resposta do Axios: as telas leem `data` e `status`.
export type RespostaFonte<T> = { data: T; status: number };

export type ReaberturaDetalhe = {
  id: number;
  tipoCalendarioId: number;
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

// DRE e UE vazias ("") significam "Todas": reabertura da rede ou da DRE.
export type CadastroReabertura = {
  id?: string | number;
  tipoCalendarioId?: number;
  dreCodigo: string;
  ueCodigo: string;
  descricao: string;
  inicio: Date | null;
  fim: Date | null;
  bimestres: number[];
};

// Contrato de apresentação: as telas de reabertura só conhecem esta fonte.
// Hoje um mock a implementa; na integração, um adaptador do BFF substitui.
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
