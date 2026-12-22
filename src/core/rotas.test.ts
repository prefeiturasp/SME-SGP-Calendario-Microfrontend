import { describe, expect, it } from "vitest";
import { ROTAS } from "./constantes";
import { ehRotaNovoEvento, resolverTela } from "./rotas";

describe("resolverTela", () => {
  it("encaminha a listagem de feriados, incluindo a barra final", () => {
    expect(resolverTela("/calendario-escolar/tipo-feriado")).toBe("tipo-feriado");
    expect(resolverTela("/calendario-escolar/tipo-feriado/")).toBe("tipo-feriado");
  });
  it("encaminha o cadastro e a alteração de feriados somente com o código UUID", () => {
    const codigo = "5b1f3c2a-8d4e-4f6a-9b7c-1d2e3f4a5b6c";
    expect(resolverTela(`${ROTAS.TIPO_FERIADO}/novo`)).toBe("tipo-feriado-cadastro");
    expect(resolverTela(`${ROTAS.TIPO_FERIADO}/novo/`)).toBe("tipo-feriado-cadastro");
    expect(resolverTela(`${ROTAS.TIPO_FERIADO}/editar/${codigo}`)).toBe("tipo-feriado-cadastro");
    expect(resolverTela(`${ROTAS.TIPO_FERIADO}/editar/${codigo}/`)).toBe("tipo-feriado-cadastro");
    expect(resolverTela(`${ROTAS.TIPO_FERIADO}/editar/12`)).toBeNull();
    expect(resolverTela(`${ROTAS.TIPO_FERIADO}/editar/abc`)).toBeNull();
    expect(resolverTela(`${ROTAS.TIPO_FERIADO}/editar`)).toBeNull();
    expect(resolverTela(`${ROTAS.TIPO_FERIADO}/editar/${codigo}/2`)).toBeNull();
    expect(resolverTela(`${ROTAS.TIPO_FERIADO}/outra`)).toBeNull();
  });
  it("encaminha as três rotas do calendário e o cadastro da reabertura", () => {
    expect(resolverTela(ROTAS.PERIODOS_ESCOLARES)).toBe("periodos-escolares");
    expect(resolverTela(`${ROTAS.PERIODOS_ESCOLARES}/`)).toBe("periodos-escolares");
    expect(resolverTela(ROTAS.PERIODO_FECHAMENTO_ABERTURA)).toBe(
      "periodo-fechamento-abertura",
    );
    expect(resolverTela(ROTAS.PERIODO_FECHAMENTO_REABERTURA)).toBe(
      "periodo-fechamento-reabertura",
    );
    expect(resolverTela(`${ROTAS.PERIODO_FECHAMENTO_REABERTURA}/novo/`)).toBe(
      "periodo-fechamento-reabertura-cadastro",
    );
    expect(resolverTela(`${ROTAS.PERIODO_FECHAMENTO_REABERTURA}/novo/10`)).toBe(
      "periodo-fechamento-reabertura-cadastro",
    );
    expect(resolverTela(`${ROTAS.PERIODO_FECHAMENTO_REABERTURA}/editar/4`)).toBe(
      "periodo-fechamento-reabertura-cadastro",
    );
    expect(resolverTela(ROTAS.TIPO_CALENDARIO_ESCOLAR)).toBe(
      "tipo-calendario-escolar",
    );
    expect(resolverTela(`${ROTAS.TIPO_CALENDARIO_ESCOLAR}/novo`)).toBe(
      "tipo-calendario-escolar-cadastro",
    );
    expect(resolverTela(`${ROTAS.TIPO_CALENDARIO_ESCOLAR}/editar/4`)).toBe(
      "tipo-calendario-escolar-cadastro",
    );
  });

  it("encaminha a listagem e o formulário de tipo de eventos", () => {
    expect(resolverTela(ROTAS.TIPO_EVENTOS)).toBe("tipo-eventos");
    expect(resolverTela(`${ROTAS.TIPO_EVENTOS}/novo`)).toBe("tipo-eventos-formulario");
    expect(resolverTela(`${ROTAS.TIPO_EVENTOS}/novo/`)).toBe("tipo-eventos-formulario");
    expect(resolverTela(`${ROTAS.TIPO_EVENTOS}/editar/3`)).toBe("tipo-eventos-formulario");
  });

  it("encaminha a lista de eventos, com ou sem tipo de calendário", () => {
    expect(resolverTela(ROTAS.EVENTOS)).toBe("eventos");
    expect(resolverTela(`${ROTAS.EVENTOS}/`)).toBe("eventos");
    expect(resolverTela(`${ROTAS.EVENTOS}/10`)).toBe("eventos");
  });

  it("encaminha o cadastro de eventos (novo e edição)", () => {
    expect(resolverTela(`${ROTAS.EVENTOS}/novo/1`)).toBe("evento-cadastro");
    expect(resolverTela(`${ROTAS.EVENTOS}/editar/5`)).toBe("evento-cadastro");
    expect(resolverTela(`${ROTAS.EVENTOS}/editar/5/1`)).toBe("evento-cadastro");
  });

  it("encaminha a tela principal do calendário escolar", () => {
    expect(resolverTela("/calendario-escolar")).toBe("calendario-escolar");
    expect(resolverTela("/calendario-escolar/")).toBe("calendario-escolar");
  });

  it("ignora rotas de calendário fora desta etapa", () => {
    expect(resolverTela("/calendario-escolar/avaliacao")).toBeNull();
    expect(resolverTela("/calendario-escolar/calendario-professor")).toBeNull();
  });
});

describe("ehRotaNovoEvento", () => {
  it("reconhece só o cadastro de novo evento", () => {
    expect(ehRotaNovoEvento(`${ROTAS.EVENTOS}/novo/00000000-0000-4000-8000-000000000011`)).toBe(
      true,
    );
    expect(ehRotaNovoEvento(`${ROTAS.EVENTOS}/editar/5/1`)).toBe(false);
    expect(ehRotaNovoEvento(ROTAS.EVENTOS)).toBe(false);
  });
});
