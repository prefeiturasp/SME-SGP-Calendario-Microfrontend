import {
  Modalidade,
  ModalidadeTipoCalendario,
  type TipoCalendario,
} from "../core/constantes";
import { getCalendarioApiUrl } from "../config";
import { deleteSgp, getSgp, postSgp, putSgp } from "../core/servico/apiSgp";

const converterModalidade = (modalidadeCalendario?: number) => {
  switch (modalidadeCalendario) {
    case ModalidadeTipoCalendario.EJA:
      return Modalidade.EJA;
    case ModalidadeTipoCalendario.CELP:
      return Modalidade.CELP;
    case ModalidadeTipoCalendario.INFANTIL:
      return Modalidade.INFANTIL;
    case ModalidadeTipoCalendario.FUNDAMENTAL_MEDIO:
      return Modalidade.FUNDAMENTAL;
    default:
      return null;
  }
};

export type TipoCalendarioDetalhe = TipoCalendario & {
  nome: string;
  situacao: boolean;
  semestre?: number;
  possuiEventos?: boolean;
  criadoPor?: string;
  criadoRF?: number | string;
  criadoEm?: string;
  alteradoPor?: string;
  alteradoRF?: number | string;
  alteradoEm?: string;
};

export type CadastroTipoCalendario = {
  id?: number | string;
  anoLetivo: number | string;
  nome: string;
  modalidade: string;
  periodo: number;
  situacao: boolean;
  semestre: number | string | null;
};

export type ModalidadeCalendario = {
  codigoUuid: string;
  descricao: string;
};

type TipoCalendarioApi = {
  codigo_uuid: string;
  nome: string;
  ano_letivo: number;
  periodo: number;
  descricao_periodo: string;
  modalidade: string;
  semestre: number | null;
  migrado?: boolean;
  situacao: boolean;
  possui_eventos?: boolean;
  criado_em?: string | null;
  criado_por?: string | null;
  criado_rf?: string | number | null;
  alterado_em?: string | null;
  alterado_por?: string | null;
  alterado_rf?: string | number | null;
};

type PaginaApi<T> = {
  itens: T[];
  total_itens: number;
  pagina_atual: number;
  tamanho_pagina: number;
};

const configApiCalendario = () => ({ baseURL: getCalendarioApiUrl() });
const normalizarTexto = (texto: string) =>
  texto.normalize("NFD").replaceAll(/[\u0300-\u036f]/g, "").toUpperCase();

export const modalidadeExigeSemestre = (descricao?: string) => {
  const normalizada = normalizarTexto(descricao || "").trim();
  return normalizada === "EJA" || normalizada === "CELP";
};

const modalidadeLegada = (descricao: string) => {
  const normalizada = normalizarTexto(descricao);
  if (normalizada.includes("EJA")) return ModalidadeTipoCalendario.EJA;
  if (normalizada.includes("CELP")) return ModalidadeTipoCalendario.CELP;
  if (normalizada.includes("INFANTIL")) return ModalidadeTipoCalendario.INFANTIL;
  if (normalizada.includes("FUNDAMENTAL") || normalizada.includes("MEDIO")) {
    return ModalidadeTipoCalendario.FUNDAMENTAL_MEDIO;
  }
  return undefined;
};

const mapearTipoCalendario = (
  item: TipoCalendarioApi,
  modalidades: ModalidadeCalendario[],
): TipoCalendarioDetalhe => {
  const modalidade = modalidades.find(
    (opcao) => opcao.codigoUuid === item.modalidade,
  );
  return {
    id: item.codigo_uuid,
    descricao: item.nome,
    nome: item.nome,
    anoLetivo: item.ano_letivo,
    periodo: item.periodo,
    descricaoPeriodo: item.descricao_periodo,
    modalidade: item.modalidade,
    modalidadeLegada: modalidade
      ? modalidadeLegada(modalidade.descricao)
      : undefined,
    semestre: item.semestre ?? undefined,
    situacao: item.situacao,
    possuiEventos: item.possui_eventos,
    criadoEm: item.criado_em ?? undefined,
    criadoPor: item.criado_por ?? undefined,
    criadoRF: item.criado_rf ?? undefined,
    alteradoEm: item.alterado_em ?? undefined,
    alteradoPor: item.alterado_por ?? undefined,
    alteradoRF: item.alterado_rf ?? undefined,
  };
};

const obterPaginaModalidades = (paginaAtual: number, tamanhoPagina: number) =>
  getSgp<PaginaApi<{ codigo_uuid: string; descricao: string }>>(
    "/calendarios/modalidades",
    {
      ...configApiCalendario(),
      params: {
        pagina_atual: paginaAtual,
        tamanho_pagina: tamanhoPagina,
      },
    },
  );

const obterTodasModalidades = async () => {
  const modalidades: ModalidadeCalendario[] = [];
  const tamanhoPagina = 10;
  let paginaAtual = 1;
  let totalItens = 0;

  do {
    const { data } = await obterPaginaModalidades(paginaAtual, tamanhoPagina);
    modalidades.push(
      ...data.itens.map((item) => ({
        codigoUuid: item.codigo_uuid,
        descricao: item.descricao,
      })),
    );
    totalItens = data.total_itens;
    paginaAtual = data.pagina_atual + 1;
    if (!data.itens.length) break;
  } while (modalidades.length < totalItens);

  return modalidades;
};

const ROTA_TIPOS_CALENDARIO = "/calendarios/tipos";
const ROTA_CALENDARIOS_DA_ABRANGENCIA = "/abrangencia/calendarios";

const obterPaginaTiposCalendario = (
  paginaAtual: number,
  tamanhoPagina: number,
  rota = ROTA_TIPOS_CALENDARIO,
) =>
  getSgp<PaginaApi<TipoCalendarioApi>>(rota, {
    ...configApiCalendario(),
    params: {
      pagina_atual: paginaAtual,
      tamanho_pagina: tamanhoPagina,
    },
  });

const obterTodosTiposCalendario = async (rota: string) => {
  const itens: TipoCalendarioApi[] = [];
  const tamanhoPagina = 100;
  let paginaAtual = 1;
  let totalItens = 0;

  do {
    const { data } = await obterPaginaTiposCalendario(paginaAtual, tamanhoPagina, rota);
    itens.push(...data.itens);
    totalItens = data.total_itens;
    paginaAtual = data.pagina_atual + 1;
    if (!data.itens.length) break;
  } while (itens.length < totalItens);

  return itens;
};

// O filtro por nome fica no cliente para ignorar acentos, o que a API não faz.
const filtrarTiposCalendarioPorNome = async (rota: string, descricao: string) => {
  const [itens, modalidades] = await Promise.all([
    obterTodosTiposCalendario(rota),
    obterTodasModalidades(),
  ]);
  const filtro = normalizarTexto(descricao);
  return {
    data: itens
      .filter((item) => normalizarTexto(item.nome).includes(filtro))
      .map((item) => mapearTipoCalendario(item, modalidades)),
  };
};

const montarPayload = (dados: CadastroTipoCalendario) => ({
  ...(dados.id ? { codigo_uuid: dados.id } : {}),
  ano_letivo: Number(dados.anoLetivo),
  nome: dados.nome,
  modalidade: dados.modalidade,
  periodo: Number(dados.periodo),
  situacao: dados.situacao,
  semestre:
    dados.semestre === "" || dados.semestre === null
      ? null
      : Number(dados.semestre),
});

export const calendarioService = {
  converterModalidade,
  modalidadeExigeSemestre,
  listarModalidades: async () => ({ data: await obterTodasModalidades() }),
  listarTiposCalendario: async (paginaAtual = 1, tamanhoPagina = 10) => {
    const [resposta, modalidades] = await Promise.all([
      obterPaginaTiposCalendario(paginaAtual, tamanhoPagina),
      obterTodasModalidades(),
    ]);
    return {
      data: {
        itens: resposta.data.itens.map((item) =>
          mapearTipoCalendario(item, modalidades),
        ),
        totalItens: resposta.data.total_itens,
        paginaAtual: resposta.data.pagina_atual,
        tamanhoPagina: resposta.data.tamanho_pagina,
      },
    };
  },
  obterTipoCalendario: async (id: number | string) => {
    const [resposta, modalidades] = await Promise.all([
      getSgp<TipoCalendarioApi>(
        `/calendarios/tipos/${id}`,
        configApiCalendario(),
      ),
      obterTodasModalidades(),
    ]);
    return { data: mapearTipoCalendario(resposta.data, modalidades) };
  },
  salvarTipoCalendario: (dados: CadastroTipoCalendario) => {
    if (dados.id) {
      return putSgp(
        `/calendarios/tipos/${dados.id}`,
        montarPayload(dados),
        configApiCalendario(),
      );
    }
    return postSgp(
      "/calendarios/tipos",
      montarPayload(dados),
      configApiCalendario(),
    );
  },
  excluirTiposCalendario: (ids: Array<string | number>) =>
    deleteSgp(
      "/calendarios/tipos/excluir",
      { codigos_uuid: ids.map(String) },
      configApiCalendario(),
    ),
  obterTiposCalendarioAutoComplete: (descricao = "") =>
    filtrarTiposCalendarioPorNome(ROTA_TIPOS_CALENDARIO, descricao),
  obterCalendariosDaAbrangencia: (descricao = "") =>
    filtrarTiposCalendarioPorNome(ROTA_CALENDARIOS_DA_ABRANGENCIA, descricao),
};
