import { afterEach, describe, expect, it } from "vitest";
import { caminhoEfetivo } from "./endereco";

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("caminhoEfetivo", () => {
  it("usa a URL do host na tela principal do calendário escolar", () => {
    window.history.replaceState(null, "", "/calendario-escolar");
    expect(caminhoEfetivo("/calendario-escolar/eventos")).toBe("/calendario-escolar");
  });

  it("não trata rotas filhas como a tela principal", () => {
    window.history.replaceState(null, "", "/calendario-escolar/avaliacao");
    expect(caminhoEfetivo("/outra")).toBe("/outra");
  });
});
