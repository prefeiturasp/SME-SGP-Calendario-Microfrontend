import type { AxiosRequestConfig } from "axios";
import { getCalendarioApiUrlOuProxy } from "../config";
import type { FontePeriodosEscolares } from "../core/periodoEscolar";
import { paraDia } from "../core/datas";
import { camposPorBimestre, type PeriodoEscolarApi } from "../core/regras/periodoEscolar";
import { getSgp, postSgp, putSgp } from "../core/servico/apiSgp";

type Cliente = {
  get: <T>(url: string, config?: AxiosRequestConfig) => Promise<{ data: T }>;
  post: <T>(url: string, dados: unknown) => Promise<{ data: T }>;
  put: <T>(url: string, dados: unknown) => Promise<{ data: T }>;
};
type CalendarioApi = {
  codigo_uuid: string;
  nome: string;
  ano_letivo: number;
  periodo: number;
  descricao_periodo: string;
  modalidade: string | null;
};
type PaginaApi = { itens: CalendarioApi[]; total_itens: number };
export type BimestresApi = {
  tipo_calendario: string;
  ano_letivo: number;
  cadastrado: boolean;
  quantidade_bimestres: number;
  periodos: {
    codigo_uuid: string | null;
    bimestre: number;
    periodo_inicio: string | null;
    periodo_fim: string | null;
  }[];
  criado_em: string | null;
  criado_por: string | null;
  criado_rf: string | null;
  alterado_em: string | null;
  alterado_por: string | null;
  alterado_rf: string | null;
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

const paraTela = (dados: BimestresApi): PeriodoEscolarApi => ({
  tipoCalendario: dados.tipo_calendario,
  anoBase: dados.ano_letivo,
  // A API devolve linhas com datas nulas antes do cadastro.
  periodos: dados.cadastrado ? dados.periodos.map((item) => ({
    id: item.codigo_uuid ?? 0,
    bimestre: item.bimestre,
    periodoInicio: item.periodo_inicio ?? "",
    periodoFim: item.periodo_fim ?? "",
  })) : [],
  criadoEm: dados.criado_em ?? undefined,
  criadoPor: dados.criado_por ?? undefined,
  criadoRF: dados.criado_rf ?? undefined,
  alteradoEm: dados.alterado_em ?? undefined,
  alteradoPor: dados.alterado_por ?? undefined,
  alteradoRF: dados.alterado_rf ?? undefined,
});

const traduzirErro = (falha: unknown): never => {
  const resposta = (falha as { response?: { status: number; data?: ErroApi } })?.response;
  if (!resposta) throw falha;
  const dados = resposta.data ?? {};
  const detalhes = dados.detalhes ?? dados.erros ?? [];
  const campos: Record<string, string> = {};
  detalhes.forEach((item) => {
    const par = camposPorBimestre[(item.bimestre ?? 0) - 1];
    if (!par) return;
    let afetados: readonly string[] = par;
    if (item.campo === "periodo_inicio") {
      afetados = [par[0]];
    } else if (item.campo === "periodo_fim") {
      afetados = [par[1]];
    }
    afetados.forEach((campo) => {
      campos[campo] = `${item.codigo || dados.codigo || "VALIDACAO"}: ${item.mensagem}`;
    });
  });
  let mensagens = detalhes.map((item) => item.mensagem);
  if (dados.mensagens?.length) {
    mensagens = dados.mensagens;
  } else if (dados.mensagem) {
    mensagens = [dados.mensagem];
  }
  const mensagensParaExibir = mensagens.length
    ? mensagens
    : ["Não foi possível concluir a operação."];
  const mensagensFormatadas = mensagensParaExibir.map((mensagem) =>
    dados.codigo ? `${dados.codigo}: ${mensagem}` : mensagem
  );
  const erro = new Error(mensagensFormatadas.join("\n"), { cause: falha });
  Object.assign(erro, {
    campos,
    response: {
      ...resposta,
      data: { ...dados, mensagens: mensagensFormatadas },
    },
  });
  throw erro;
};

const normalizar = (texto: string) => texto.normalize("NFD").replaceAll(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
const recurso = (id: number | string) => `/bimestres/calendarios/${encodeURIComponent(String(id))}`;

export const criarFonteApiPeriodosEscolares = (cliente: Cliente): FontePeriodosEscolares => ({
  listarCalendarios: async (pesquisa = "") => {
    try {
      const itens: CalendarioApi[] = [];
      let pagina = 1;
      let total = 0;
      do {
        const { data } = await cliente.get<PaginaApi>("/calendarios/tipos", {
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
  obterPorTipoCalendario: async (id) => {
    try { return paraTela((await cliente.get<BimestresApi>(recurso(id))).data); }
    catch (error_) { return traduzirErro(error_); }
  },
  salvar: async (dados) => {
    const corpo = { periodos: dados.periodos.map((item) => ({
      bimestre: item.bimestre,
      periodo_inicio: paraDia(item.periodoInicio)?.format("YYYY-MM-DD") ?? null,
      periodo_fim: paraDia(item.periodoFim)?.format("YYYY-MM-DD") ?? null,
    })) };
    const operacao = dados.periodos.some((item) => !!item.id) ? cliente.put.bind(cliente) : cliente.post.bind(cliente);
    try { return paraTela((await operacao<BimestresApi>(recurso(dados.tipoCalendario), corpo)).data); }
    catch (error_) { return traduzirErro(error_); }
  },
});

// Reutiliza o token e o tratamento de sessão expirada do NOVO-SGP.
export const periodoEscolarService = criarFonteApiPeriodosEscolares({
  get: (url, config) => getSgp(url, { ...config, baseURL: getCalendarioApiUrlOuProxy() }),
  post: (url, dados) => postSgp(url, dados, { baseURL: getCalendarioApiUrlOuProxy() }),
  put: (url, dados) => putSgp(url, dados, { baseURL: getCalendarioApiUrlOuProxy() }),
});
