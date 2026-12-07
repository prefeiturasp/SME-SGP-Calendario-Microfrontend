import { CODIGOS_POR_TELA } from "../core/acesso/permissoes";

const paraBase64Url = (texto: string) =>
  btoa(String.fromCodePoint(...new TextEncoder().encode(texto)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

export const criarToken = (claims: Record<string, unknown>) =>
  `cabecalho.${paraBase64Url(JSON.stringify(claims))}.assinatura`;

export const TOKEN_COM_TODAS_AS_PERMISSOES = criarToken({
  roles: Object.values(CODIGOS_POR_TELA).flatMap((codigos) => Object.values(codigos)),
});
