import type { TipoCalendario } from "./constantes";
import type { ValorData } from "./datas";
import type { PeriodoEscolarApi } from "./regras/periodoEscolar";

export type CadastroPeriodosEscolares = {
  tipoCalendario: number | string;
  anoBase?: number;
  periodos: {
    id?: number | string;
    bimestre: number;
    periodoInicio: ValorData;
    periodoFim: ValorData;
  }[];
};

// Contrato de apresentação independente do transporte da API.
export type FontePeriodosEscolares = {
  listarCalendarios: (pesquisa?: string) => Promise<TipoCalendario[]>;
  obterPorTipoCalendario: (
    id: number | string
  ) => Promise<PeriodoEscolarApi | null>;
  salvar: (dados: CadastroPeriodosEscolares) => Promise<PeriodoEscolarApi>;
};

export const errosCamposPeriodo = (falha: unknown): Record<string, string> =>
  (falha as { campos?: Record<string, string> } | null)?.campos ?? {};
