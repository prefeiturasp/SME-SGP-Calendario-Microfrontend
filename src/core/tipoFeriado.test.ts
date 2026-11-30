import { describe, expect, it } from "vitest";
import { dayjs } from "./datas";
import {
  ANO_FERIADO_FIXO,
  caiEm29DeFevereiro,
  campoDaRecusa,
  criarRecusa,
  criarRecusaComCodigo,
  dataFeriadoParaCampo,
  dataFeriadoParaEnvio,
  ehCodigoTipoFeriado,
  ehNaoEncontrado,
} from "./tipoFeriado";

describe("datas do tipo de feriado", () => {
  it("envia o fixo no ano 1900, como o legado, e o móvel com a data completa", () => {
    const data = dayjs("2027-04-21");

    expect(dataFeriadoParaEnvio(data, 1)).toBe(`${ANO_FERIADO_FIXO}-04-21`);
    expect(dataFeriadoParaEnvio(data, 2)).toBe("2027-04-21");
  });

  it("abre o fixo no ano corrente e mantém o ano do móvel", () => {
    const hoje = dayjs("2026-11-24");

    expect(dataFeriadoParaCampo("1900-09-07", 1, hoje)?.format("YYYY-MM-DD")).toBe(
      "2026-09-07"
    );
    expect(dataFeriadoParaCampo("2027-03-26", 2, hoje)?.format("YYYY-MM-DD")).toBe(
      "2027-03-26"
    );
  });

  it("recusa datas fora do formato do contrato em vez de adivinhar", () => {
    expect(dataFeriadoParaCampo("07/09/1900", 1)).toBeNull();
    expect(dataFeriadoParaCampo("2026-02-30", 2)).toBeNull();
    expect(dataFeriadoParaCampo("", 2)).toBeNull();
  });

  it("identifica 29/02, que o fixo não aceita", () => {
    expect(caiEm29DeFevereiro(dayjs("2028-02-29"))).toBe(true);
    expect(caiEm29DeFevereiro(dayjs("2028-02-28"))).toBe(false);
    expect(caiEm29DeFevereiro(null)).toBe(false);
  });
});

describe("falhas do tipo de feriado", () => {
  it("reconhece somente o 404 como registro inexistente", () => {
    expect(ehNaoEncontrado({ response: { status: 404 } })).toBe(true);
    expect(ehNaoEncontrado({ response: { status: 409 } })).toBe(false);
    expect(ehNaoEncontrado(new Error("rede"))).toBe(false);
    expect(ehNaoEncontrado(undefined)).toBe(false);
  });

  it("liga o código da recusa da API ao campo do formulário", () => {
    const recusa = (codigo: string, ...mensagens: string[]) =>
      campoDaRecusa(criarRecusaComCodigo(409, codigo, mensagens));

    expect(recusa("TIPO_FERIADO_NOME_DUPLICADO", "O feriado 'Natal' já existe.")).toEqual({
      campo: "nome",
      mensagem: "O feriado 'Natal' já existe.",
    });
    expect(recusa("TIPO_FERIADO_NOME_INVALIDO", "Informe o nome do feriado.")?.campo).toBe("nome");
    expect(recusa("TIPO_FERIADO_ABRANGENCIA_INVALIDA", "Abrangência")?.campo).toBe("abrangencia");
    expect(recusa("TIPO_FERIADO_DATA_INVALIDA", "Data", "Formato")).toEqual({
      campo: "dataFeriado",
      mensagem: "Data Formato",
    });
  });

  it("não aponta campo quando a recusa não indica um", () => {
    expect(
      campoDaRecusa(criarRecusaComCodigo(409, "TIPO_FERIADO_BLOQUEADO_POR_EVENTOS", ["Vinculado"]))
    ).toBeNull();
    expect(campoDaRecusa(criarRecusaComCodigo(400, "TIPO_FERIADO_INVALIDO", ["Dois campos"]))).toBeNull();
    expect(campoDaRecusa(criarRecusaComCodigo(409, "TIPO_FERIADO_NOME_DUPLICADO", []))).toBeNull();
    expect(campoDaRecusa(criarRecusaComCodigo(409, "toString", ["Herdado do objeto"]))).toBeNull();
    expect(campoDaRecusa(criarRecusa(409, "Sem código"))).toBeNull();
    expect(campoDaRecusa(new Error("rede"))).toBeNull();
    expect(campoDaRecusa(undefined)).toBeNull();
  });
});

describe("código do tipo de feriado", () => {
  it("aceita só o UUID canônico que a API devolve", () => {
    expect(ehCodigoTipoFeriado("5b1f3c2a-8d4e-4f6a-9b7c-1d2e3f4a5b6c")).toBe(true);
    expect(ehCodigoTipoFeriado("5B1F3C2A-8D4E-4F6A-9B7C-1D2E3F4A5B6C")).toBe(true);
    expect(ehCodigoTipoFeriado("5b1f3c2a8d4e4f6a9b7c1d2e3f4a5b6c")).toBe(false);
    expect(ehCodigoTipoFeriado("5b1f3c2a-8d4e-4f6a-9b7c-1d2e3f4a5b6")).toBe(false);
    expect(ehCodigoTipoFeriado("12")).toBe(false);
    expect(ehCodigoTipoFeriado(12)).toBe(false);
    expect(ehCodigoTipoFeriado(undefined)).toBe(false);
  });
});
