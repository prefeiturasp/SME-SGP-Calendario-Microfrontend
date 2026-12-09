import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TItemTipoEvento } from "~/services/tipoEventoService";

const mocks = vi.hoisted(() => ({
  listar: vi.fn(),
  exibirErrosApi: vi.fn(),
}));

vi.mock("~/core/config/alertas", () => ({ exibirErrosApi: mocks.exibirErrosApi }));
vi.mock("~/services/tipoEventoService", () => ({ tipoEventoService: { listar: mocks.listar } }));

import { ListaPaginada } from "./ListaPaginada";

const item = (
  codigo_uuid: number,
  descricao: string,
  extra: Partial<TItemTipoEvento> = {},
): TItemTipoEvento => ({
  codigo_uuid,
  descricao,
  letivo: 1,
  local_ocorrencia: 1,
  tipo_data: 1,
  possui_eventos: false,
  alterado_em: "2024-01-01T00:00:00Z",
  alterado_por: "Usuário",
  alterado_rf: "123456",
  criado_em: "2024-01-01T00:00:00Z",
  criado_por: "Usuário",
  criado_rf: "123456",
  concomitancia: false,
  dependencia: false,
  ativo: true,
  ...extra,
});

const itens = [item(1, "Reunião"), item(2, "Prova"), item(3, "Feriado", { local_ocorrencia: 2 })];

const resposta = (lista: TItemTipoEvento[] = itens, total = lista.length) => ({
  status: 200,
  data: { itens: lista, total_itens: total, pagina_atual: 1, tamanho_pagina: 10 },
});

const colunas = [{ title: "Tipo", dataIndex: "descricao" }];

const elemento = (props: Partial<ComponentProps<typeof ListaPaginada>> = {}) => (
  <ListaPaginada
    id="lista"
    colunaChave="codigo_uuid"
    colunas={colunas}
    {...props}
  />
);

const renderizarCarregado = async (props: Partial<ComponentProps<typeof ListaPaginada>> = {}) => {
  const tela = render(elemento(props));
  await screen.findByText("Reunião");
  return tela;
};

const linhaDe = (texto: string) => screen.getByText(texto).closest("tr") as HTMLElement;
const checkboxDe = (texto: string) =>
  linhaDe(texto).querySelector("input[type=checkbox]") as HTMLInputElement;
const celulaSelecaoDe = (texto: string) =>
  linhaDe(texto).querySelector(".ant-table-selection-column") as HTMLElement;
const pagina = (numero: number) =>
  document.querySelector(`.ant-pagination-item-${numero}`) as HTMLElement;
const idsSelecionados = (selecionarItems: ReturnType<typeof vi.fn>) =>
  selecionarItems.mock.lastCall?.[0].map((i: TItemTipoEvento) => i.codigo_uuid);

describe("ListaPaginada (tipo-eventos)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listar.mockReset();
    mocks.listar.mockResolvedValue(resposta());
  });

  describe("carregamento", () => {
    it("busca a primeira página com 10 itens e exibe o retorno", async () => {
      await renderizarCarregado();

      expect(mocks.listar).toHaveBeenCalledWith({ pagina_atual: 1, tamanho_pagina: 10 });
      expect(document.querySelectorAll("tbody tr.ant-table-row")).toHaveLength(3);
    });

    it("busca uma única vez na montagem", async () => {
      await renderizarCarregado();

      expect(mocks.listar).toHaveBeenCalledTimes(1);
    });

    it("repassa os filtros para o service", async () => {
      await renderizarCarregado({ filtro: { descricao: "reu", local_ocorrencia: 3, letivo: 2 } });

      expect(mocks.listar).toHaveBeenCalledWith({
        pagina_atual: 1,
        tamanho_pagina: 10,
        descricao: "reu",
        local_ocorrencia: 3,
        letivo: 2,
      });
    });

    it("mostra 'Sem dados' quando a API não retorna itens", async () => {
      mocks.listar.mockResolvedValue(resposta([]));
      render(elemento());

      await waitFor(() => expect(mocks.listar).toHaveBeenCalled());
      expect(await screen.findByText("Sem dados")).toBeTruthy();
      expect(mocks.exibirErrosApi).not.toHaveBeenCalled();
    });

    it("mostra 'Sem dados' quando a resposta vem sem a lista de itens", async () => {
      mocks.listar.mockResolvedValue({ status: 200, data: { total_itens: 0 } });
      render(elemento());

      expect(await screen.findByText("Sem dados")).toBeTruthy();
      expect(mocks.exibirErrosApi).not.toHaveBeenCalled();
    });

    it("exibe o erro da API e encerra o carregamento", async () => {
      const erro = new Error("falhou");
      mocks.listar.mockRejectedValue(erro);
      render(elemento());

      await waitFor(() => expect(mocks.exibirErrosApi).toHaveBeenCalledWith(erro));
      await waitFor(() => expect(document.querySelector(".ant-spin-spinning")).toBeNull());
    });
  });

  describe("paginação e recarga", () => {
    beforeEach(() => {
      mocks.listar.mockResolvedValue(resposta(itens, 25));
    });

    it("pede ao service a página escolhida", async () => {
      await renderizarCarregado();

      fireEvent.click(pagina(2));

      await waitFor(() =>
        expect(mocks.listar).toHaveBeenLastCalledWith({ pagina_atual: 2, tamanho_pagina: 10 }),
      );
    });

    it("pede ao service o novo tamanho de página", async () => {
      await renderizarCarregado();

      fireEvent.mouseDown(
        document.querySelector(".ant-pagination-options-size-changer .ant-select-selector") as HTMLElement,
      );
      fireEvent.click(await screen.findByText("20 Linhas", { selector: ".ant-select-item-option-content" }));

      await waitFor(() =>
        expect(mocks.listar).toHaveBeenLastCalledWith({ pagina_atual: 1, tamanho_pagina: 20 }),
      );
    });

    it("volta para a primeira página e recarrega quando muda o filtro", async () => {
      const { rerender } = await renderizarCarregado();
      fireEvent.click(pagina(2));
      await waitFor(() => expect(mocks.listar.mock.lastCall?.[0]).toMatchObject({ pagina_atual: 2 }));

      rerender(elemento({ filtro: { letivo: 2 } }));

      await waitFor(() =>
        expect(mocks.listar.mock.lastCall?.[0]).toMatchObject({ pagina_atual: 1, letivo: 2 }),
      );
    });

    it("volta para a primeira página quando o total cabe no novo tamanho de página", async () => {
      await renderizarCarregado();
      fireEvent.click(pagina(3));
      await waitFor(() => expect(mocks.listar.mock.lastCall?.[0]).toMatchObject({ pagina_atual: 3 }));
      await waitFor(() => expect(document.querySelector(".ant-spin-spinning")).toBeNull());

      fireEvent.mouseDown(
        document.querySelector(".ant-pagination-options-size-changer .ant-select-selector") as HTMLElement,
      );
      fireEvent.click(await screen.findByText("50 Linhas", { selector: ".ant-select-item-option-content" }));

      await waitFor(() =>
        expect(mocks.listar).toHaveBeenLastCalledWith({ pagina_atual: 1, tamanho_pagina: 50 }),
      );
    });

    it("recarrega a lista quando atualizarLista muda", async () => {
      const { rerender } = await renderizarCarregado({ atualizarLista: false });
      mocks.listar.mockClear();

      rerender(elemento({ atualizarLista: true }));

      await waitFor(() => expect(mocks.listar).toHaveBeenCalledTimes(1));
    });

    it("aplica o filtro alterado durante um carregamento", async () => {
      let concluir: (valor: unknown) => void = () => { };
      mocks.listar.mockReturnValueOnce(new Promise((resolve) => (concluir = resolve)));
      const { rerender } = render(elemento({ filtro: {} }));

      rerender(elemento({ filtro: { letivo: 2 } }));
      await act(async () => concluir(resposta()));

      expect(mocks.listar.mock.lastCall?.[0]).toMatchObject({ letivo: 2 });
    });
  });

  describe("clique e seleção", () => {
    it("chama onClick com o item ao clicar na linha, sem selecioná-la", async () => {
      const onClick = vi.fn();
      await renderizarCarregado({ onClick, multiSelecao: true });

      fireEvent.click(screen.getByText("Prova"));

      expect(onClick).toHaveBeenCalledTimes(1);
      expect(onClick.mock.calls[0][0]).toEqual(itens[1]);
      expect(checkboxDe("Prova").checked).toBe(false);
    });

    it("clicar na linha sem onClick não seleciona nada", async () => {
      await renderizarCarregado({ multiSelecao: true });

      fireEvent.click(screen.getByText("Prova"));

      expect(checkboxDe("Prova").checked).toBe(false);
    });

    it("clicar no próprio checkbox alterna a seleção uma única vez", async () => {
      const selecionarItems = vi.fn();
      await renderizarCarregado({ multiSelecao: true, selecionarItems });

      fireEvent.click(checkboxDe("Reunião").closest(".ant-checkbox-wrapper") as HTMLElement);

      expect(checkboxDe("Reunião").checked).toBe(true);
      expect(idsSelecionados(selecionarItems)).toEqual([1]);
    });

    it("seleciona e desmarca pelos checkboxes, informando os itens", async () => {
      const onClick = vi.fn();
      const selecionarItems = vi.fn();
      await renderizarCarregado({ multiSelecao: true, selecionarItems, onClick });

      fireEvent.click(checkboxDe("Reunião"));
      fireEvent.click(checkboxDe("Prova"));
      expect(idsSelecionados(selecionarItems)).toEqual([1, 2]);

      fireEvent.click(checkboxDe("Reunião"));
      expect(idsSelecionados(selecionarItems)).toEqual([2]);
      expect(onClick).not.toHaveBeenCalled();
    });

    it("alterna a seleção ao clicar na célula do checkbox", async () => {
      const selecionarItems = vi.fn();
      await renderizarCarregado({ multiSelecao: true, selecionarItems });

      fireEvent.click(celulaSelecaoDe("Reunião"));
      fireEvent.click(celulaSelecaoDe("Prova"));
      expect(idsSelecionados(selecionarItems)).toEqual([1, 2]);

      fireEvent.click(celulaSelecaoDe("Reunião"));
      expect(idsSelecionados(selecionarItems)).toEqual([2]);
    });

    it("sem multiSelecao, oculta a coluna de seleção", async () => {
      const { container } = await renderizarCarregado();

      expect(container.querySelector(".ocultar-coluna-multi-selecao")).toBeTruthy();
    });

    it("seleciona todos pelo clique na célula do cabeçalho", async () => {
      const selecionarItems = vi.fn();
      await renderizarCarregado({ multiSelecao: true, selecionarItems });

      fireEvent.click(document.querySelector("thead .ant-table-selection-column") as HTMLElement);

      expect(idsSelecionados(selecionarItems)).toEqual([1, 2, 3]);
    });

    it("descarta a seleção ao trocar de página", async () => {
      mocks.listar.mockResolvedValue(resposta(itens, 25));
      const selecionarItems = vi.fn();
      await renderizarCarregado({ multiSelecao: true, selecionarItems });
      fireEvent.click(checkboxDe("Reunião"));

      fireEvent.click(pagina(2));

      await waitFor(() => expect(idsSelecionados(selecionarItems)).toEqual([]));
      await waitFor(() => expect(checkboxDe("Reunião").checked).toBe(false));
    });

    it("bloqueia a seleção de tipos que possuem eventos e explica o motivo", async () => {
      mocks.listar.mockResolvedValue(resposta([item(1, "Reunião", { possui_eventos: true })]));
      const selecionarItems = vi.fn();
      await renderizarCarregado({ multiSelecao: true, selecionarItems });
      selecionarItems.mockClear();

      expect(checkboxDe("Reunião").disabled).toBe(true);
      fireEvent.click(celulaSelecaoDe("Reunião"));
      expect(selecionarItems).not.toHaveBeenCalled();
      fireEvent.mouseEnter(checkboxDe("Reunião").closest(".ant-checkbox-wrapper")!.parentElement!);
      expect(await screen.findByText("Está associado a evento")).toBeTruthy();
    });

    it("desmarca todos ao clicar novamente na célula do cabeçalho", async () => {
      const selecionarItems = vi.fn();
      await renderizarCarregado({ multiSelecao: true, selecionarItems });
      const cabecalho = () => document.querySelector("thead .ant-table-selection-column") as HTMLElement;

      fireEvent.click(cabecalho());
      fireEvent.click(cabecalho());

      expect(idsSelecionados(selecionarItems)).toEqual([]);
    });

    it("não seleciona nada ao clicar em outra coluna do cabeçalho", async () => {
      const selecionarItems = vi.fn();
      await renderizarCarregado({ multiSelecao: true, selecionarItems });
      selecionarItems.mockClear();

      fireEvent.click(screen.getByText("Tipo"));

      expect(selecionarItems).not.toHaveBeenCalled();
    });

    it("selecionar todos ignora os tipos que possuem eventos", async () => {
      mocks.listar.mockResolvedValue(
        resposta([item(1, "Reunião"), item(2, "Prova", { possui_eventos: true })]),
      );
      const selecionarItems = vi.fn();
      await renderizarCarregado({ multiSelecao: true, selecionarItems });

      fireEvent.click(document.querySelector("thead .ant-table-selection-column") as HTMLElement);

      expect(idsSelecionados(selecionarItems)).toEqual([1]);
    });
  });

  it("renderiza o conteúdo expandido das linhas informadas", async () => {
    await renderizarCarregado({
      expandedRowKeys: [2],
      expandedRowRender: (linha: TItemTipoEvento) => <span>Detalhe de {linha.descricao}</span>,
    });

    expect(screen.getByText("Detalhe de Prova")).toBeTruthy();
    expect(screen.queryByText("Detalhe de Reunião")).toBeNull();
  });
});
