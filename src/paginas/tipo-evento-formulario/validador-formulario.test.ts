import { describe, expect, it } from "vitest";
import { TipoEventoValidadorFormulario } from "./validador-formulario";

const validos = {
  descricao: "Reunião",
  local_ocorrencia: 1,
  letivo: 1,
  tipo_data: 1,
  concomitancia: true,
  dependencia: false,
  ativo: true,
};

const errosDe = (dados: unknown): string[] => {
  try {
    TipoEventoValidadorFormulario.validar(dados);
    return [];
  } catch (falha) {
    return (falha as { errors: string[] }).errors;
  }
};

describe("TipoEventoValidadorFormulario", () => {
  it("formata os dados: apara a descrição, converte textos e descarta campos extras", () => {
    expect(
      TipoEventoValidadorFormulario.formatar({
        ...validos,
        descricao: "  Reunião  ",
        local_ocorrencia: "5",
        letivo: "3",
        extra: "x",
      }),
    ).toEqual({ ...validos, local_ocorrencia: 5, letivo: 3 });
  });

  it("acumula as mensagens de todos os campos obrigatórios", () => {
    expect(errosDe({})).toEqual(
      expect.arrayContaining([
        "Digite o nome do tipo de evento",
        "Selecione um local de ocorrência",
        "Selecione um letivo",
        "Selecione o tipo de data",
        "Informe a concomitância",
        "Informe a dependência",
        "Informe a situação",
      ]),
    );
  });

  it.each([
    [{ descricao: "   " }, "Digite o nome do tipo de evento"],
    [{ descricao: "a".repeat(101) }, "O nome deve ter no máximo 100 caracteres"],
    [{ local_ocorrencia: 6 }, "Local de ocorrência inválido"],
    [{ letivo: 4 }, "Letivo inválido"],
    [{ tipo_data: 3 }, "Tipo de data inválido"],
  ])("rejeita %o", (alteracao, mensagem) => {
    expect(errosDe({ ...validos, ...alteracao })).toEqual([mensagem]);
  });

  it("aceita a descrição com exatamente 100 caracteres", () => {
    expect(errosDe({ ...validos, descricao: "a".repeat(100) })).toEqual([]);
  });
});
