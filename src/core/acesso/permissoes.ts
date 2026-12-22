import { ROTAS, type PermissoesTela } from "../constantes";

export type TelaComPermissao = Exclude<
  (typeof ROTAS)[keyof typeof ROTAS],
  typeof ROTAS.CALENDARIO_ESCOLAR
>;

type CodigosDaTela = { consultar: string; incluir: string; excluir: string; alterar: string };

// No enum Permissao do SGP, cada tela ocupa quatro códigos seguidos, nesta ordem.
const aPartirDe = (primeiro: number): CodigosDaTela => ({
  consultar: String(primeiro),
  incluir: String(primeiro + 1),
  excluir: String(primeiro + 2),
  alterar: String(primeiro + 3),
});

export const CODIGOS_POR_TELA: Record<TelaComPermissao, CodigosDaTela> = {
  [ROTAS.TIPO_CALENDARIO_ESCOLAR]: aPartirDe(64),
  [ROTAS.PERIODOS_ESCOLARES]: aPartirDe(68),
  [ROTAS.PERIODO_FECHAMENTO_ABERTURA]: aPartirDe(72),
  [ROTAS.PERIODO_FECHAMENTO_REABERTURA]: aPartirDe(76),
  [ROTAS.TIPO_FERIADO]: aPartirDe(80),
  [ROTAS.TIPO_EVENTOS]: aPartirDe(84),
  [ROTAS.EVENTOS]: aPartirDe(88),
};

export const permissoesDaTela = (
  roles: string[],
  tela: TelaComPermissao
): Required<PermissoesTela> => {
  const codigos = CODIGOS_POR_TELA[tela];
  return {
    podeConsultar: roles.includes(codigos.consultar),
    podeIncluir: roles.includes(codigos.incluir),
    podeAlterar: roles.includes(codigos.alterar),
    podeExcluir: roles.includes(codigos.excluir),
  };
};
