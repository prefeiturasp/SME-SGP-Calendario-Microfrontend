import type { AxiosRequestConfig } from "axios";
import { getCalendarioApiUrl } from "../config";
import { APLICACAO_SGP, type TipoCalendario } from "../core/constantes";
import { paraDataApi } from "../core/datas";
import type {
  FechamentoAbertura,
  FechamentoBimestre,
} from "../core/regras/fechamentoAbertura";
import { getSgp, postSgp } from "../core/servico/apiSgp";

type Cliente = {
  get: <T>(url: string, config?: AxiosRequestConfig) => Promise<{ data: T }>;
  post: <T>(url: string, dados: unknown) => Promise<{ data: T }>;
};

type CalendarioApi = {
  codigo_uuid: string;
  nome: string;
  ano_letivo: number;
  periodo: number;
  descricao_periodo: string;
  modalidade: string | null;
};

type PaginaApi<T> = {
  itens: T[];
  total_itens: number;
};

type DetalheErro = {
  codigo?: string;
  mensagem: string;
  bimestre?: number | null;
  campo?: string | null;
};

type ErroApi = {
  codigo?: string;
  mensagens?: string[];
  mensagem?: string;
  detalhes?: DetalheErro[];
  erros?: DetalheErro[];
};

type ErroFechamento = Error & {
  campos?: Record<string, string>;
  response?: { status?: number; data?: ErroApi };
};

const RECURSO = "/periodos/fechamentos/aberturas";
const normalizar = (texto: string) =>
  texto
    .normalize("NFD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .trim();
const chaveInicio = (bimestre: number) =>
  `bimestre${bimestre}InicioDoFechamento`;
const chaveFim = (bimestre: number) =>
  `bimestre${bimestre}FinalDoFechamento`;

const mapearCalendario = (item: CalendarioApi): TipoCalendario => ({
  id: item.codigo_uuid,
  descricao: item.nome,
  nome: item.nome,
  anoLetivo: item.ano_letivo,
  periodo: item.periodo,
  descricaoPeriodo: item.descricao_periodo,
  modalidade: item.modalidade ?? undefined,
});

const mensagensDoErro = (dados: ErroApi) => {
  if (dados.mensagens?.length) return dados.mensagens;
  if (dados.mensagem) return [dados.mensagem];
  const detalhes = dados.detalhes ?? dados.erros ?? [];
  return detalhes.map((item) => item.mensagem).filter(Boolean);
};

const traduzirErro = (falha: unknown): never => {
  const resposta = (
    falha as { response?: { status?: number; data?: ErroApi } }
  )?.response;
  if (!resposta) throw falha;
  const dados = resposta.data ?? {};
  const campos: Record<string, string> = {};
  const detalhes = dados.detalhes ?? dados.erros ?? [];
  detalhes.forEach((item) => {
    if (!item.bimestre) return;
    const mensagem = item.codigo
      ? `${item.codigo}: ${item.mensagem}`
      : item.mensagem;
    const campo = item.campo?.toLocaleLowerCase();
    let afetados = [chaveInicio(item.bimestre), chaveFim(item.bimestre)];
    if (campo?.includes("inicio")) {
      afetados = [chaveInicio(item.bimestre)];
    } else if (campo?.includes("final") || campo?.includes("fim")) {
      afetados = [chaveFim(item.bimestre)];
    }
    afetados.forEach((nome) => {
      campos[nome] = mensagem;
    });
  });
  const mensagens = mensagensDoErro(dados);
  const exibidas = mensagens.length
    ? mensagens
    : ["Não foi possível concluir a operação."];
  const erro = new Error(exibidas.join("\n"), { cause: falha }) as ErroFechamento;
  erro.campos = campos;
  erro.response = {
    ...resposta,
    data: { ...dados, mensagens: exibidas },
  };
  throw erro;
};

const dataApi = (valor: FechamentoBimestre["inicioDoFechamento"]) => {
  const data = paraDataApi(valor);
  return data?.toISOString() ?? null;
};

const montarPayload = (dados: FechamentoAbertura) => ({
  ...(dados.id ? { id: dados.id } : {}),
  tipoCalendarioId: dados.tipoCalendarioId,
  dreId: dados.dreId ?? null,
  ueId: dados.ueId ?? null,
  migrado: !!dados.migrado,
  confirmouAlteracaoHierarquica: false,
  aplicacao: APLICACAO_SGP,
  fechamentosBimestres: dados.fechamentosBimestres.map((item) => ({
    ...(item.id ? { id: item.id } : {}),
    bimestre: item.bimestre,
    periodoEscolarId: item.periodoEscolarId,
    inicioDoFechamento: dataApi(item.inicioDoFechamento),
    finalDoFechamento: dataApi(item.finalDoFechamento),
  })),
});

export const errosCamposFechamento = (falha: unknown) =>
  (falha as ErroFechamento | null)?.campos ?? {};

export const criarFonteApiPeriodoFechamento = (cliente: Cliente) => ({
  listarCalendarios: async (pesquisa = "") => {
    try {
      const itens: CalendarioApi[] = [];
      let pagina = 1;
      let total = 0;
      do {
        const proxima_pagina = pagina++;
        const params = new URLSearchParams({ pagina_atual: String(proxima_pagina), tamanho_pagina: "100" });

        const nome = normalizar(pesquisa);
        if (nome) {
          params.append("nome", nome);
        }

        const { data } = await cliente.get<PaginaApi<CalendarioApi>>(
          "/calendarios/tipos",
          { params },
        );
        itens.push(...data.itens);
        total = data.total_itens;
        if (!data.itens.length) break;
      } while (itens.length < total);
      return itens
        .map(mapearCalendario);
    } catch (error) {
      return traduzirErro(error);
    }
  },
  listarCalendariosAbrangencia: async (pesquisa = "") => {
    try {
      const itens: CalendarioApi[] = [];
      let pagina = 1;
      let total = 0;
      do {
        const { data } = await cliente.get<PaginaApi<CalendarioApi>>("/abrangencia/calendarios", {
          params: { pagina_atual: pagina++, tamanho_pagina: 100 },
        });
        itens.push(...data.itens);
        total = data.total_itens;
        if (!data.itens.length) break;
      } while (itens.length < total);
      const filtro = normalizar(pesquisa);
      return itens.filter((item) => normalizar(item.nome).includes(filtro)).map((item) => ({
        id: item.codigo_uuid,
        descricao: item.nome,
        nome: item.nome,
        anoLetivo: item.ano_letivo,
        periodo: item.periodo,
        descricaoPeriodo: item.descricao_periodo,
        modalidade: item.modalidade ?? undefined,
      }));
    } catch (error_) { return traduzirErro(error_); }
  },
  obterPorTipoCalendario: async (tipoCalendarioId: number | string) => {
    try {
      const { data } = await cliente.get<FechamentoAbertura>(RECURSO, {
        params: { tipoCalendarioId, aplicacao: APLICACAO_SGP },
      });
      return data;
    } catch (error) {
      return traduzirErro(error);
    }
  },
  salvar: async (fechamento: FechamentoAbertura) => {
    try {
      await cliente.post(RECURSO, montarPayload(fechamento));
      const { data } = await cliente.get<FechamentoAbertura>(RECURSO, {
        params: {
          tipoCalendarioId: fechamento.tipoCalendarioId,
          aplicacao: APLICACAO_SGP
        }
      });
      return data;
    } catch (error) {
      return traduzirErro(error);
    }
  },
});

const api = () => ({ baseURL: getCalendarioApiUrl() });

// O cliente compartilhado envia o Bearer do NOVO-SGP.
export const periodoFechamentoService = criarFonteApiPeriodoFechamento({
  get: (url, config) => getSgp(url, { ...config, ...api() }),
  post: (url, dados) => postSgp(url, dados, api()),
});
