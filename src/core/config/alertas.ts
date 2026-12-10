import { Modal, notification } from "antd";
import { getAntdModal, getAntdNotification } from "./antd-static-api";
import type { OpcoesConfirmacao } from "./antd-static-api";

const exibirAlerta = (tipo: "success" | "error" | "warning", mensagem: string) => {
  const titulos = {
    success: "Sucesso",
    error: "Erro",
    warning: "Aviso",
  };
  const classes = {
    success: "sucesso",
    error: "erro",
    warning: "aviso",
  };
  const config = {
    message: titulos[tipo],
    description: mensagem,
    duration: 6,
    className: `alerta-${classes[tipo]}`,
  };
  const api = getAntdNotification();
  if (api?.[tipo]) {
    api[tipo](config);
    return;
  }
  notification[tipo](config);
};

export const sucesso = (mensagem: string) => exibirAlerta("success", mensagem);

export const erro = (mensagem: string) => exibirAlerta("error", mensagem);

export const aviso = (mensagem: string) => exibirAlerta("warning", mensagem);

const STATUS_REGRA_NEGOCIO = 601;

export const mensagemApi = (dados: unknown, padrao: string) =>
  typeof dados === "string" && dados.trim() ? dados : padrao;

export const exibirErrosApi = (falha: unknown, logado = true) => {
  const cancelado = falha as { message?: string };
  if (!logado || cancelado?.message === "tokenExpirado") return;

  const resposta = falha as {
    response?: { status?: number; data?: { mensagens?: string[] } };
  };
  const mensagens = resposta.response?.data?.mensagens;
  const exibir = resposta.response?.status === STATUS_REGRA_NEGOCIO ? aviso : erro;
  if (mensagens?.length) {
    mensagens.forEach((mensagem) => exibir(mensagem));
    return;
  }
  erro("Ocorreu um erro interno.");
};

type ResultadoExclusao = { mensagem: string; sucesso: boolean };

export const exibirRecusasDaExclusao = (itens: ResultadoExclusao[] | null | undefined) => {
  const recusados = (itens ?? []).filter((item) => !item.sucesso);
  recusados.forEach((item) => erro(item.mensagem));
  return recusados.length === 0;
};

export const confirmar = (
  titulo: string,
  texto = "",
  textoNegrito = "",
  textoOk?: string,
  textoCancelar?: string,
  conteudoReactElement?: React.ReactNode,
  opcoes: OpcoesConfirmacao = {}
) => {
  const conteudo = conteudoReactElement ?? [texto, textoNegrito].filter(Boolean).join(" ");
  return new Promise<boolean>((resolve) => {
    const config = {
      title: titulo,
      content: conteudo,
      okText: textoOk || "Confirmar",
      cancelText: textoCancelar || "Cancelar",
      onOk: () => resolve(true),
      onCancel: () => resolve(false),
      ...opcoes,
    };
    const modalApi = getAntdModal();
    if (modalApi?.confirm) {
      modalApi.confirm(config);
      return;
    }
    Modal.confirm(config);
  });
};
