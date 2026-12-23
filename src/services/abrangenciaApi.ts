import { getCalendarioApiUrl } from "../config";
import type { Abrangencia } from "../core/regras/reabertura";
import { getSgp } from "../core/servico/apiSgp";

const api = () => ({ baseURL: getCalendarioApiUrl() });

export const abrangenciaApi = {
  listarDres: (consideraHistorico: boolean) =>
    getSgp<Abrangencia[]>("/abrangencia/dres", {
      ...api(),
      params: { considera_historico: consideraHistorico },
    }),
  listarUes: (
    dreCodigo: string,
    modalidade: number | null,
    consideraHistorico: boolean,
    anoLetivo?: number,
  ) =>
    getSgp<Abrangencia[]>(`/abrangencia/dres/${encodeURIComponent(dreCodigo)}/ues`, {
      ...api(),
      params: {
        considera_historico: consideraHistorico,
        modalidade: modalidade ?? undefined,
        ano_letivo: anoLetivo,
      },
    }),
};
