import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSgp: vi.fn(),
  postSgp: vi.fn(),
  putSgp: vi.fn(),
  deleteSgp: vi.fn(),
  getCalendarioApiUrl: vi.fn(),
}));

vi.mock("~/core/servico/apiSgp", () => ({
  getSgp: mocks.getSgp,
  postSgp: mocks.postSgp,
  putSgp: mocks.putSgp,
  deleteSgp: mocks.deleteSgp,
}));
vi.mock("~/config", () => ({ getCalendarioApiUrl: mocks.getCalendarioApiUrl }));

import { tipoEventoService } from "./tipoEventoService";

const urlChamada = () => new URL(mocks.getSgp.mock.calls[0][0], "http://teste/");

describe("tipoEventoService.listar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCalendarioApiUrl.mockReturnValue("https://calendario.exemplo/api/v1");
    mocks.getSgp.mockResolvedValue({ status: 200, data: { itens: [] } });
  });

  it("consulta o recurso de tipos de evento na API do Calendário, só com a paginação", async () => {
    await tipoEventoService.listar({ pagina_atual: 1, tamanho_pagina: 10 });

    expect(mocks.getSgp).toHaveBeenCalledWith(
      "eventos/tipos-de-evento/?pagina_atual=1&tamanho_pagina=10",
      { baseURL: "https://calendario.exemplo/api/v1" },
    );
  });

  it("envia os filtros informados, codificando a descrição", async () => {
    await tipoEventoService.listar({
      pagina_atual: 2,
      tamanho_pagina: 20,
      descricao: "reunião & prova",
      local_ocorrencia: 4,
      letivo: 3,
    });

    expect(Object.fromEntries(urlChamada().searchParams)).toEqual({
      pagina_atual: "2",
      tamanho_pagina: "20",
      descricao: "reunião & prova",
      local_ocorrencia: "4",
      letivo: "3",
    });
  });

  it("omite filtros vazios (seleção limpa chega como 0)", async () => {
    await tipoEventoService.listar({
      pagina_atual: 1,
      tamanho_pagina: 10,
      descricao: "",
      local_ocorrencia: 0 as never,
      letivo: 0 as never,
    });

    expect([...urlChamada().searchParams.keys()]).toEqual(["pagina_atual", "tamanho_pagina"]);
  });

  it("devolve a resposta da API e propaga falhas", async () => {
    const resposta = { status: 200, data: { itens: [], total_itens: 0 } };
    mocks.getSgp.mockResolvedValueOnce(resposta);
    await expect(tipoEventoService.listar({ pagina_atual: 1, tamanho_pagina: 10 })).resolves.toBe(resposta);

    const erro = new Error("falhou");
    mocks.getSgp.mockRejectedValueOnce(erro);
    await expect(tipoEventoService.listar({ pagina_atual: 1, tamanho_pagina: 10 })).rejects.toBe(erro);
  });
});

describe("tipoEventoService (cadastro e manutenção)", () => {
  const config = { baseURL: "https://calendario.exemplo/api/v1" };
  const dados = {
    descricao: "Reunião",
    letivo: 1 as const,
    local_ocorrencia: 2 as const,
    tipo_data: 1 as const,
    concomitancia: true,
    dependencia: false,
    ativo: true,
  };
  // Campos de leitura não podem voltar para a API.
  const comExtras = { ...dados, codigo_uuid: 1, possui_eventos: true };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCalendarioApiUrl.mockReturnValue(config.baseURL);
  });

  it("consulta um tipo de evento pelo código", async () => {
    await tipoEventoService.obtemPorCodigoUUID({ codigo_uuid: "abc" });

    expect(mocks.getSgp).toHaveBeenCalledWith("eventos/tipos-de-evento/abc/", config);
  });

  it("cadastra enviando apenas os campos do formulário", async () => {
    await tipoEventoService.cadastrar(comExtras);

    expect(mocks.postSgp).toHaveBeenCalledWith("eventos/tipos-de-evento/", dados, config);
  });

  it("atualiza o tipo de evento do código informado", async () => {
    await tipoEventoService.atualizar({ codigo_uuid: "abc", dados: comExtras });

    expect(mocks.putSgp).toHaveBeenCalledWith("eventos/tipos-de-evento/abc/", dados, config);
  });

  it("exclui em lote", async () => {
    await tipoEventoService.excluir({ codigos_uuid: ["a", "b"] });

    expect(mocks.deleteSgp).toHaveBeenCalledWith(
      "eventos/tipos-de-evento/excluir/",
      { codigos_uuid: ["a", "b"] },
      config,
    );
  });
});
