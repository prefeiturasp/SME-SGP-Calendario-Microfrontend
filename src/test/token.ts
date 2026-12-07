import { CODIGOS_POR_TELA, type TelaComPermissao } from "../core/acesso/permissoes";
import type { PermissoesTela } from "../core/constantes";
import { criarToken } from "../mocks/tokenMock";

export const rolesDaTela = (tela: TelaComPermissao, permissoes: PermissoesTela) => {
  const codigos = CODIGOS_POR_TELA[tela];
  return [
    permissoes.podeConsultar && codigos.consultar,
    permissoes.podeIncluir && codigos.incluir,
    permissoes.podeExcluir && codigos.excluir,
    permissoes.podeAlterar && codigos.alterar,
  ].filter((codigo): codigo is string => !!codigo);
};

export const tokenComPermissoes = (tela: TelaComPermissao, permissoes: PermissoesTela) =>
  criarToken({ roles: rolesDaTela(tela, permissoes) });
