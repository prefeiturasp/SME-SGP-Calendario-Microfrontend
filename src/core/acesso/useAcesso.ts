import { useMemo } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "../../types/redux";
import { permissoesDaTela, type TelaComPermissao } from "./permissoes";
import { lerRolesDoToken } from "./token";

const useTokenDaSessao = () => useSelector((state: RootState) => state.usuario?.token);

export const useAcesso = (tela: TelaComPermissao) => {
  const token = useTokenDaSessao();
  return useMemo(() => permissoesDaTela(lerRolesDoToken(token), tela), [token, tela]);
};
