import { describe, expect, it } from "vitest";
import { corpoDoErro, mensagensDoCorpo, normalizarErroApi } from "./erroApi";

const falha = (status: number, data?: unknown) => ({ response: { status, data } });

describe("mensagensDoCorpo", () => {
  it("usa a lista de mensagens quando existe", () => {
    expect(mensagensDoCorpo({ codigo: "X", mensagens: ["Uma.", "Duas."] })).toEqual([
      "Uma.",
      "Duas.",
    ]);
  });

  it("junta as mensagens dos campos", () => {
    expect(
      mensagensDoCorpo({
        codigo: "VALIDACAO",
        mensagem: "O evento não pôde ser salvo.",
        erros: [
          { campo: "nome", mensagem: "Informe o nome." },
          { campo: null, mensagem: "Fora do bimestre." },
        ],
      }),
    ).toEqual(["Informe o nome.", "Fora do bimestre."]);
  });

  it("cai na mensagem única ou no detail", () => {
    expect(mensagensDoCorpo({ mensagem: "Geral." })).toEqual(["Geral."]);
    expect(mensagensDoCorpo({ detail: "Não autenticado." })).toEqual(["Não autenticado."]);
    expect(mensagensDoCorpo({})).toEqual([]);
    expect(mensagensDoCorpo()).toEqual([]);
  });
});

describe("normalizarErroApi", () => {
  it("preenche as mensagens e mantém o código, os erros e o status", () => {
    const erro = falha(400, {
      codigo: "VALIDACAO",
      erros: [{ campo: "nome", mensagem: "Informe o nome." }],
    });

    expect(normalizarErroApi(erro)).toBe(erro);
    expect(erro.response.data).toEqual({
      codigo: "VALIDACAO",
      erros: [{ campo: "nome", mensagem: "Informe o nome." }],
      mensagens: ["Informe o nome."],
    });
  });

  it("mantém o aviso de confirmação (602) e a recusa de acesso (403)", () => {
    const aviso = normalizarErroApi(
      falha(602, { codigo: "CONFIRMACAO_NECESSARIA", mensagem: "Confirme a data." }),
    );
    const recusa = normalizarErroApi(
      falha(403, { codigo: "PERMISSION_DENIED", mensagens: ["Sem permissão."] }),
    );

    expect(corpoDoErro(aviso)).toEqual({
      status: 602,
      dados: {
        codigo: "CONFIRMACAO_NECESSARIA",
        mensagem: "Confirme a data.",
        mensagens: ["Confirme a data."],
      },
    });
    expect(corpoDoErro(recusa).dados?.mensagens).toEqual(["Sem permissão."]);
  });

  it("ignora falhas sem corpo", () => {
    const semResposta = new Error("rede");
    const textoPuro = falha(500, "erro");

    expect(normalizarErroApi(semResposta)).toBe(semResposta);
    expect(normalizarErroApi(textoPuro).response.data).toBe("erro");
    expect(corpoDoErro(textoPuro)).toEqual({ status: 500, dados: undefined });
    expect(normalizarErroApi(null)).toBeNull();
  });
});
