import { beforeEach, describe, expect, it, vi } from "vitest";
import { definirUrlApiCalendario } from "../config";

vi.mock("../core/servico/apiSgp", () => ({ getSgp: vi.fn() }));

import { getSgp } from "../core/servico/apiSgp";
import { abrangenciaApi } from "./abrangenciaApi";

const get = vi.mocked(getSgp);
const BASE = "https://calendario.test/api/v1";

beforeEach(() => {
  vi.clearAllMocks();
  definirUrlApiCalendario(`${BASE}/`);
});

describe("abrangência do perfil na API do Calendário", () => {
  it("lista as DREs atuais ou históricas", () => {
    abrangenciaApi.listarDres(false);
    abrangenciaApi.listarDres(true);

    expect(get).toHaveBeenNthCalledWith(1, "/abrangencia/dres", {
      baseURL: BASE,
      params: { considera_historico: false },
    });
    expect(get).toHaveBeenNthCalledWith(2, "/abrangencia/dres", {
      baseURL: BASE,
      params: { considera_historico: true },
    });
  });

  it("lista as UEs da DRE na modalidade e no ano do calendário", () => {
    abrangenciaApi.listarUes("108100", 3, true, 2026);

    expect(get).toHaveBeenCalledWith("/abrangencia/dres/108100/ues", {
      baseURL: BASE,
      params: { considera_historico: true, modalidade: 3, ano_letivo: 2026 },
    });
  });

  it("não deixa o código da DRE mudar o caminho da rota", () => {
    abrangenciaApi.listarUes("10/../1", null, false, 2026);

    expect(get).toHaveBeenCalledWith("/abrangencia/dres/10%2F..%2F1/ues", expect.anything());
  });

  it("não envia a modalidade quando o calendário não tem uma", () => {
    abrangenciaApi.listarUes("108100", null, false, 2026);

    expect(get).toHaveBeenCalledWith("/abrangencia/dres/108100/ues", {
      baseURL: BASE,
      params: { considera_historico: false, modalidade: undefined, ano_letivo: 2026 },
    });
  });
});
