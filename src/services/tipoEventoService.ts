import { getCalendarioApiUrl } from "~/config";
import { deleteSgp, getSgp, postSgp, putSgp } from "~/core/servico/apiSgp";

export type TLetivoTipoEvento = 1 | 2 | 3
export type TLocalOcorrenciaTipoEvento = 1 | 2 | 3 | 4 | 5
export type TTipoDataTipoEvento = 1 | 2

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

export type TDadosAuditoriaTipoEvento = {
    criado_em: string;
    criado_por: string;
    criado_rf: string;
    alterado_em: string;
    alterado_por: string;
    alterado_rf: string;
}

export type TDadosFormularioTipoEvento = {
    descricao: string;
    local_ocorrencia: TLocalOcorrenciaTipoEvento;
    letivo: TLetivoTipoEvento;
    tipo_data: TTipoDataTipoEvento;
    concomitancia: boolean;
    dependencia: boolean;
    ativo: boolean;
}

export type TItemTipoEvento = TDadosAuditoriaTipoEvento & TDadosFormularioTipoEvento & {
    codigo_uuid: number;
    possui_eventos: boolean;
}

const configApiCalendario = () => ({ baseURL: getCalendarioApiUrl() });

const DOMINIO_BASE = "eventos/tipos-de-evento/";

const dadosFormatados = (dados: TDadosFormularioTipoEvento) => ({
    descricao: dados.descricao,
    letivo: dados.letivo,
    local_ocorrencia: dados.local_ocorrencia,
    concomitancia: dados.concomitancia,
    tipo_data: dados.tipo_data,
    dependencia: dados.dependencia,
    ativo: dados.ativo,
});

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
    },

    obtemPorCodigoUUID: async ({ codigo_uuid }: { codigo_uuid: string }) => {
        return await getSgp<TItemTipoEvento>(
            `${DOMINIO_BASE}${codigo_uuid}/`,
            configApiCalendario(),
        );
    },

    cadastrar: async (dados: TDadosFormularioTipoEvento) => {
        return await postSgp<TItemTipoEvento>(
            `${DOMINIO_BASE}`,
            dadosFormatados(dados),
            configApiCalendario(),
        );
    },

    atualizar: async ({ dados, codigo_uuid }: { dados: TDadosFormularioTipoEvento, codigo_uuid: string }) => {
        return await putSgp<TItemTipoEvento>(
            `${DOMINIO_BASE}${codigo_uuid}/`,
            dadosFormatados(dados),
            configApiCalendario(),
        );
    },
}