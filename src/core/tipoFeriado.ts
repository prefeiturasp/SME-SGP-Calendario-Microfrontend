import { dayjs, paraDia, type ValorData } from "./datas";
import type { Dayjs } from "dayjs";

export type AbrangenciaFeriado = 1 | 2 | 3;
export type TipoFeriado = 1 | 2;

export const ABRANGENCIAS_FERIADO = [
  { value: 1, label: "Nacional" },
  { value: 2, label: "Estadual" },
  { value: 3, label: "Municipal" },
] as const;

export const TIPOS_FERIADO = [
  { value: 1, label: "Fixo" },
  { value: 2, label: "Móvel" },
] as const;

export type ConsultaTiposFeriado = {
  nome: string;
  abrangencia: 0 | AbrangenciaFeriado;
  tipo: 0 | TipoFeriado;
  pagina: number;
  tamanhoPagina: number;
};

export type TipoFeriadoResumo = {
  id: string;
  nome: string;
  descricaoAbrangencia: string;
  descricaoTipo: string;
};

export type PaginaTiposFeriado = {
  itens: TipoFeriadoResumo[];
  total: number;
};

export type DadosTipoFeriado = {
  nome: string;
  abrangencia: AbrangenciaFeriado;
  tipo: TipoFeriado;
  dataFeriado: string;
  ativo: boolean;
};

export type TipoFeriadoDetalhe = DadosTipoFeriado & {
  id: string;
  possuiEventos: boolean;
  criadoEm?: string;
  criadoPor?: string;
  criadoRf?: string;
  alteradoEm?: string;
  alteradoPor?: string;
  alteradoRf?: string;
};

export type FonteTiposFeriado = {
  listar: (consulta: ConsultaTiposFeriado) => Promise<PaginaTiposFeriado>;
  obter: (id: string) => Promise<TipoFeriadoDetalhe>;
  cadastrar: (dados: DadosTipoFeriado) => Promise<TipoFeriadoDetalhe>;
  alterar: (id: string, dados: DadosTipoFeriado) => Promise<TipoFeriadoDetalhe>;
  excluir: (ids: string[]) => Promise<void>;
};

export const MENSAGENS_TIPO_FERIADO = {
  nomeObrigatorio: "Informe o nome do feriado.",
  nomeTamanho: "O nome deve ter no máximo 50 caracteres.",
  abrangencia: "Informe a abrangência: Nacional, Estadual ou Municipal.",
  tipo: "Informe o tipo: Fixo ou Móvel.",
  dataFeriado: "Informe a data do feriado.",
  data29Fevereiro: "Feriado fixo não pode ser em 29/02, que não existe todo ano.",
  ativo: "Informe a situação: ativo ou inativo.",
  idsObrigatorios: "Informe ao menos um tipo de feriado.",
  idInvalido: "O código UUID do tipo de feriado é inválido.",
  naoEncontrado: "O tipo de feriado informado não foi encontrado.",
  exclusaoNaoPermitida: "Nenhum tipo de feriado foi excluído.",
  selecionadoNaoEncontrado: "Um ou mais tipos de feriado selecionados não existem mais.",
  nomeDuplicado: (nome: string) => `O feriado '${nome}' já existe.`,
  comEventos: (nome: string) =>
    `O feriado '${nome}' possui eventos vinculados e não pode ser alterado nem excluído.`,
} as const;

export type RecusaTipoFeriado = {
  response: { status: number; data: { codigo?: string; mensagens: string[] } };
};

export const criarRecusaComCodigo = (
  status: number,
  codigo: string | undefined,
  mensagens: string[]
): RecusaTipoFeriado => ({
  response: { status, data: codigo ? { codigo, mensagens } : { mensagens } },
});

export const criarRecusa = (status: number, ...mensagens: string[]): RecusaTipoFeriado =>
  criarRecusaComCodigo(status, undefined, mensagens);

export const CODIGO_NOME_DUPLICADO = "TIPO_FERIADO_NOME_DUPLICADO";

export type CampoTipoFeriado = keyof DadosTipoFeriado;

const CAMPO_DO_CODIGO = new Map<string, CampoTipoFeriado>([
  [CODIGO_NOME_DUPLICADO, "nome"],
  ["TIPO_FERIADO_NOME_INVALIDO", "nome"],
  ["TIPO_FERIADO_ABRANGENCIA_INVALIDA", "abrangencia"],
  ["TIPO_FERIADO_DATA_INVALIDA", "dataFeriado"],
]);

export const campoDaRecusa = (
  falha: unknown
): { campo: CampoTipoFeriado; mensagem: string } | null => {
  const dados = (falha as Partial<RecusaTipoFeriado> | undefined)?.response?.data;
  const campo = dados?.codigo ? CAMPO_DO_CODIGO.get(dados.codigo) : undefined;
  if (!campo || !dados?.mensagens?.length) return null;
  return { campo, mensagem: dados.mensagens.join(" ") };
};

const FORMATO_CODIGO = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

export const ehCodigoTipoFeriado = (valor: unknown): valor is string =>
  typeof valor === "string" && FORMATO_CODIGO.test(valor);

export const TIPO_FERIADO_FIXO: TipoFeriado = 1;
export const ANO_FERIADO_FIXO = 1900;
export const TAMANHO_NOME_FERIADO = 50;

export const DESCRICOES_ABRANGENCIA: Record<AbrangenciaFeriado, string> = {
  1: "Nacional",
  2: "Estadual",
  3: "Municipal",
};

export const DESCRICOES_TIPO: Record<TipoFeriado, string> = { 1: "Fixo", 2: "Móvel" };

export const caiEm29DeFevereiro = (valor: ValorData) => {
  const dia = paraDia(valor);
  return !!dia && dia.month() === 1 && dia.date() === 29;
};

export const dataFeriadoParaEnvio = (data: Dayjs, tipo: TipoFeriado) =>
  tipo === TIPO_FERIADO_FIXO
    ? `${ANO_FERIADO_FIXO}-${data.format("MM-DD")}`
    : data.format("YYYY-MM-DD");

// Com o ano corrente, o calendário do campo não abre em 1900.
export const dataFeriadoParaCampo = (
  dataFeriado: string,
  tipo: TipoFeriado,
  hoje: Dayjs = dayjs()
): Dayjs | null => {
  const data = dayjs(dataFeriado, "YYYY-MM-DD", true);
  if (!data.isValid()) return null;
  return tipo === TIPO_FERIADO_FIXO ? data.year(hoje.year()) : data;
};

const statusDaFalha = (falha: unknown) =>
  (falha as { response?: { status?: number } } | undefined)?.response?.status;

export const ehNaoEncontrado = (falha: unknown) => statusDaFalha(falha) === 404;

export const ehRecusaDeAcesso = (falha: unknown) => {
  const status = statusDaFalha(falha);
  return status === 401 || status === 403;
};
