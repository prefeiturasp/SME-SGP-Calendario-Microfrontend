import type {
  ListaReabertura,
  ReaberturaDetalhe,
} from "../core/fechamentoReabertura";
import { deleteSgp, getSgp, postSgp, putSgp } from "../core/servico/apiSgp";

export type { ReaberturaDetalhe } from "../core/fechamentoReabertura";

const urlPadrao = "v1/fechamentos/reaberturas";

export const fechamentoReaberturaService = {
  listar: (
    pagina: number,
    registros: number,
    filtro: Record<string, unknown>,
  ) =>
    getSgp<ListaReabertura>(
      `${urlPadrao}?numeroPagina=${pagina}&numeroRegistros=${registros}`,
      { params: filtro },
    ),
  obterPorId: (id: string | number) => getSgp<ReaberturaDetalhe>(`${urlPadrao}/${id}`),
  salvar: (parametros: Record<string, unknown>) => {
    const id = parametros.id;
    if ((typeof id === "string" || typeof id === "number") && id) {
      return putSgp(`${urlPadrao}/${id}`, parametros);
    }
    return postSgp(urlPadrao, parametros);
  },
  deletar: (ids: Array<string | number>) => deleteSgp(urlPadrao, ids),
};
