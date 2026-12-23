import { getCalendarioApiUrl } from "../config";
import { formatarDia, horaSemFuso } from "../core/datas";
import { normalizarErroApi } from "../core/erroApi";
import {
  MENSAGENS_REABERTURA,
  type CadastroReabertura,
  type FonteFechamentoReabertura,
  type ReaberturaDetalhe,
} from "../core/fechamentoReabertura";
import { mesclarAbrangencias } from "../core/regras/reabertura";
import { deleteSgp, getSgp, postSgp, putSgp } from "../core/servico/apiSgp";
import { abrangenciaApi } from "./abrangenciaApi";
import { calendarioService } from "./calendarioService";

type ItemApi = {
  codigo_uuid: string;
  descricao: string | null;
  data_inicio: string | null;
  data_fim: string | null;
  bimestres: number[];
  quantidade_bimestres_calendario: number;
};
type PaginaApi = { itens: ItemApi[]; total_itens: number };
type DetalheApi = ItemApi & {
  tipo_calendario_uuid: string;
  dre_codigo: string | null;
  ue_codigo: string | null;
  criado_em: string | null;
  criado_por: string | null;
  criado_rf: string | null;
  alterado_em: string | null;
  alterado_por: string | null;
  alterado_rf: string | null;
};
type Dependencias = {
  calendarios: Pick<
    typeof calendarioService,
    "obterCalendariosDaAbrangencia" | "converterModalidade"
  >;
  abrangencias: Pick<typeof abrangenciaApi, "listarDres" | "listarUes">;
};

const DEPENDENCIAS_PADRAO: Dependencias = {
  calendarios: calendarioService,
  abrangencias: abrangenciaApi,
};

// As rotas de reabertura terminam em barra; sem ela o Django redireciona.
const RECURSO = "/reaberturas/";

const api = () => ({ baseURL: getCalendarioApiUrl() });

const texto = (valor: unknown) => (typeof valor === "string" && valor ? valor : undefined);

const bimestresMarcados = (bimestres: number[], quantidade: number) =>
  Array.from({ length: quantidade }, (_, indice) => bimestres.includes(indice + 1));

const paraReabertura = (
  item: ItemApi,
  escopo: Pick<ReaberturaDetalhe, "tipoCalendarioId" | "dreCodigo" | "ueCodigo">,
): ReaberturaDetalhe => ({
  ...escopo,
  id: item.codigo_uuid,
  descricao: item.descricao ?? "",
  dataInicio: item.data_inicio ?? "",
  dataFim: item.data_fim ?? "",
  bimestres: bimestresMarcados(item.bimestres, item.quantidade_bimestres_calendario),
});

const paraDetalhe = (dados: DetalheApi): ReaberturaDetalhe => ({
  ...paraReabertura(dados, {
    tipoCalendarioId: dados.tipo_calendario_uuid,
    dreCodigo: dados.dre_codigo ?? undefined,
    ueCodigo: dados.ue_codigo ?? undefined,
  }),
  criadoEm: horaSemFuso(dados.criado_em),
  criadoPor: dados.criado_por ?? undefined,
  criadoRf: dados.criado_rf ?? undefined,
  alteradoEm: horaSemFuso(dados.alterado_em),
  alteradoPor: dados.alterado_por ?? undefined,
  alteradoRf: dados.alterado_rf ?? undefined,
});

const paraCorpo = (dados: CadastroReabertura) => ({
  tipo_calendario_uuid: dados.tipoCalendarioId,
  dre_codigo: dados.dreCodigo || null,
  ue_codigo: dados.ueCodigo || null,
  descricao: dados.descricao,
  data_inicio: formatarDia(dados.inicio, "YYYY-MM-DD") || null,
  data_fim: formatarDia(dados.fim, "YYYY-MM-DD") || null,
  bimestres: dados.bimestres,
});

const comErroNormalizado = async <T>(chamada: () => Promise<T>) => {
  try {
    return await chamada();
  } catch (error_) {
    throw normalizarErroApi(error_);
  }
};

export const criarFonteApiFechamentoReabertura = ({
  calendarios,
  abrangencias,
}: Dependencias = DEPENDENCIAS_PADRAO): FonteFechamentoReabertura => ({
  listarCalendarios: (descricao = "") =>
    comErroNormalizado(async () => {
      const { data } = await calendarios.obterCalendariosDaAbrangencia(descricao);
      return { data, status: 200 };
    }),
  // A gravação aceita os vínculos atuais e os históricos; as listas mostram os dois.
  listarDres: () =>
    comErroNormalizado(async () => {
      const [atuais, historicas] = await Promise.all([
        abrangencias.listarDres(false),
        abrangencias.listarDres(true),
      ]);
      return { data: mesclarAbrangencias(atuais.data, historicas.data), status: 200 };
    }),
  listarUes: (dreCodigo, calendario) =>
    comErroNormalizado(async () => {
      const modalidade = calendarios.converterModalidade(calendario.modalidadeLegada);
      const [atuais, historicas] = await Promise.all([
        abrangencias.listarUes(dreCodigo, modalidade, false, calendario.anoLetivo),
        abrangencias.listarUes(dreCodigo, modalidade, true, calendario.anoLetivo),
      ]);
      return { data: mesclarAbrangencias(atuais.data, historicas.data), status: 200 };
    }),
  listar: (pagina, registros, filtro) =>
    comErroNormalizado(async () => {
      const escopo = {
        tipoCalendarioId: String(filtro.tipoCalendarioId),
        dreCodigo: texto(filtro.dreCodigo),
        ueCodigo: texto(filtro.ueCodigo),
      };
      const resposta = await getSgp<PaginaApi>(RECURSO, {
        ...api(),
        params: {
          tipo_calendario_uuid: escopo.tipoCalendarioId,
          dre_codigo: escopo.dreCodigo,
          ue_codigo: escopo.ueCodigo,
          pagina_atual: pagina,
          tamanho_pagina: registros,
        },
      });
      return {
        data: {
          items: resposta.data.itens.map((item) => paraReabertura(item, escopo)),
          totalRegistros: resposta.data.total_itens,
        },
        status: resposta.status,
      };
    }),
  obterPorId: (id) =>
    comErroNormalizado(async () => {
      const resposta = await getSgp<DetalheApi>(`${RECURSO}${id}/`, api());
      return { data: paraDetalhe(resposta.data), status: resposta.status };
    }),
  salvar: (dados) =>
    comErroNormalizado(async () => {
      if (dados.id === undefined) {
        const resposta = await postSgp(RECURSO, paraCorpo(dados), api());
        return { data: MENSAGENS_REABERTURA.cadastrada, status: resposta.status };
      }
      const resposta = await putSgp(`${RECURSO}${dados.id}/`, paraCorpo(dados), api());
      return { data: MENSAGENS_REABERTURA.alterada, status: resposta.status };
    }),
  deletar: (ids) =>
    comErroNormalizado(async () => {
      const resposta = await deleteSgp(RECURSO, { codigos_uuid: ids.map(String) }, api());
      return { data: MENSAGENS_REABERTURA.excluida, status: resposta.status };
    }),
});

export const fechamentoReaberturaApi = criarFonteApiFechamentoReabertura();
