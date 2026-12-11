import { formatarDia, horaSemFuso } from "../core/datas";
import {
  MENSAGENS_REABERTURA,
  type CadastroReabertura,
  type FonteFechamentoReabertura,
  type ReaberturaDetalhe,
} from "../core/fechamentoReabertura";
import { mesclarAbrangencias } from "../core/regras/reabertura";
import { clienteCalendario, type ClienteHttp } from "../core/servico/apiCalendario";
import { abrangenciaService } from "./abrangenciaService";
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
type ErroApi = {
  codigo?: string;
  mensagem?: string;
  mensagens?: string[];
  erros?: Array<{ mensagem?: string }>;
};
type FalhaHttp = { response?: { status: number; data?: ErroApi } };

type Dependencias = {
  calendarios: Pick<
    typeof calendarioService,
    "obterTiposCalendarioAutoComplete" | "converterModalidade"
  >;
  abrangencias: Pick<typeof abrangenciaService, "buscarDres" | "buscarUes">;
};

// As rotas de reabertura terminam em barra; sem ela o Django redireciona.
const RECURSO = "/reaberturas/";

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

const mensagensDoErro = (dados: ErroApi | undefined) => {
  if (dados?.mensagens?.length) return dados.mensagens;
  const porCampo = (dados?.erros ?? []).flatMap((erro) => (erro.mensagem ? [erro.mensagem] : []));
  if (porCampo.length) return porCampo;
  return dados?.mensagem ? [dados.mensagem] : [];
};

// As telas mostram os erros pelo formato { codigo, mensagens } do SGP.
const traduzirErro = (falha: unknown): never => {
  const resposta = (falha as FalhaHttp | undefined)?.response;
  if (!resposta) throw falha;
  throw {
    response: {
      status: resposta.status,
      data: { codigo: resposta.data?.codigo, mensagens: mensagensDoErro(resposta.data) },
    },
  };
};

const comErroTraduzido = async <T>(chamada: () => Promise<T>) => {
  try {
    return await chamada();
  } catch (error_) {
    return traduzirErro(error_);
  }
};

export const criarFonteApiFechamentoReabertura = (
  cliente: ClienteHttp,
  { calendarios, abrangencias }: Dependencias = {
    calendarios: calendarioService,
    abrangencias: abrangenciaService,
  },
): FonteFechamentoReabertura => ({
  listarCalendarios: async (descricao = "") => {
    const { data } = await calendarios.obterTiposCalendarioAutoComplete(descricao);
    return { data, status: 200 };
  },
  listarDres: () => abrangencias.buscarDres(),
  listarUes: async (dreCodigo, calendario) => {
    const modalidade = calendarios.converterModalidade(calendario.modalidadeLegada);
    const [atuais, historicas] = await Promise.all([
      abrangencias.buscarUes(dreCodigo, modalidade, false, calendario.anoLetivo),
      abrangencias.buscarUes(dreCodigo, modalidade, true, calendario.anoLetivo),
    ]);
    return { data: mesclarAbrangencias(atuais.data, historicas.data), status: 200 };
  },
  listar: (pagina, registros, filtro) =>
    comErroTraduzido(async () => {
      const escopo = {
        tipoCalendarioId: String(filtro.tipoCalendarioId),
        dreCodigo: texto(filtro.dreCodigo),
        ueCodigo: texto(filtro.ueCodigo),
      };
      const resposta = await cliente.get<PaginaApi>(RECURSO, {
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
    comErroTraduzido(async () => {
      const resposta = await cliente.get<DetalheApi>(`${RECURSO}${id}/`);
      return { data: paraDetalhe(resposta.data), status: resposta.status };
    }),
  salvar: (dados) =>
    comErroTraduzido(async () => {
      if (dados.id === undefined) {
        const resposta = await cliente.post(RECURSO, paraCorpo(dados));
        return { data: MENSAGENS_REABERTURA.cadastrada, status: resposta.status };
      }
      const resposta = await cliente.put(`${RECURSO}${dados.id}/`, paraCorpo(dados));
      return { data: MENSAGENS_REABERTURA.alterada, status: resposta.status };
    }),
  deletar: (ids) =>
    comErroTraduzido(async () => {
      const resposta = await cliente.delete(RECURSO, {
        data: { codigos_uuid: ids.map(String) },
      });
      return { data: MENSAGENS_REABERTURA.excluida, status: resposta.status };
    }),
});

export const fechamentoReaberturaApi = criarFonteApiFechamentoReabertura(clienteCalendario);
