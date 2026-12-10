export type ErroCampo = { campo?: string | null; codigo?: string; mensagem: string };

export type CorpoErroApi = {
  codigo?: string;
  mensagens?: string[];
  mensagem?: string;
  detail?: string;
  erros?: ErroCampo[];
};

type FalhaHttp = { response?: { status?: number; data?: unknown } };

export const mensagensDoCorpo = (dados?: CorpoErroApi): string[] => {
  if (!dados) return [];
  if (dados.mensagens?.length) return dados.mensagens;
  const dosCampos = (dados.erros ?? []).map((erro) => erro.mensagem).filter(Boolean);
  if (dosCampos.length) return dosCampos;
  return [dados.mensagem ?? dados.detail].filter((mensagem): mensagem is string => !!mensagem);
};

export const normalizarErroApi = <T>(falha: T): T => {
  const resposta = (falha as FalhaHttp | null)?.response;
  const dados = resposta?.data;
  if (dados && typeof dados === "object") {
    (dados as CorpoErroApi).mensagens = mensagensDoCorpo(dados as CorpoErroApi);
  }
  return falha;
};

export const corpoDoErro = (falha: unknown) => {
  const resposta = (falha as FalhaHttp | null)?.response;
  return {
    status: resposta?.status,
    dados: (resposta?.data && typeof resposta.data === "object"
      ? resposta.data
      : undefined) as CorpoErroApi | undefined,
  };
};
