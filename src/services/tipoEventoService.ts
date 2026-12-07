import { getCalendarioApiUrl } from "~/config";
import { deleteSgp, getSgp } from "~/core/servico/apiSgp";

export type TLetivoTipoEvento = 1 | 2 | 3
export type TLocalOcorrenciaTipoEvento = 1 | 2 | 3 | 4 | 5
type TTipoDataTipoEvento = 1 | 2

type PaginaApi<T> = {
    itens: T[];
    total_itens: number;
    pagina_atual: number;
    tamanho_pagina: number;
};

export type TFiltrosListarTiposEvento = {
    pagina_atual: number;
    tamanho_pagina: number;
    descricao?: string;
    local_ocorrencia?: TLocalOcorrenciaTipoEvento;
    letivo?: TLetivoTipoEvento;
}

export type TItemTipoEvento = {
    codigo_uuid: number;
    descricao: string;
    local_ocorrencia: TLocalOcorrenciaTipoEvento;
    letivo: TLetivoTipoEvento;
    tipo_data: TTipoDataTipoEvento;
    possui_eventos: boolean;
}

const configApiCalendario = () => ({ baseURL: getCalendarioApiUrl() });

const DOMINIO_BASE = "eventos/tipos-de-evento/";

export const tipoEventoService = {
    listar: async (filtros: TFiltrosListarTiposEvento) => {
        const queryParams = new URLSearchParams();
        queryParams.append('pagina_atual', filtros.pagina_atual.toString());
        queryParams.append('tamanho_pagina', filtros.tamanho_pagina.toString());

        if (filtros.descricao) {
            queryParams.append('descricao', filtros.descricao);
        }

        if (filtros.local_ocorrencia) {
            queryParams.append('local_ocorrencia', filtros.local_ocorrencia.toString());
        }

        if (filtros.letivo) {
            queryParams.append('letivo', filtros.letivo.toString());
        }

        return await getSgp<PaginaApi<TItemTipoEvento>>(
            `${DOMINIO_BASE}?${queryParams.toString()}`,
            {
                ...configApiCalendario()
            }
        );
    },

    excluir: async ({ codigos_uuid }: { codigos_uuid: string[] }) => {
        return await deleteSgp<void>(
            `${DOMINIO_BASE}excluir/`,
            { codigos_uuid },
            configApiCalendario(),
        );
    }
}