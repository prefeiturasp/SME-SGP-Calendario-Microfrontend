import { useState, useEffect } from 'react';

import { Table, Tooltip } from 'antd';

import { exibirErrosApi } from '~/core/config/alertas';

import { tipoEventoService, type TFiltrosListarTiposEvento, type TItemTipoEvento } from '~/services/tipoEventoService';

import type { TableRowSelection } from 'antd/es/table/interface';

import './styles.css';

type TListaPaginadaProps = {
  colunas: any[];
  multiSelecao?: boolean;
  onClick?: (item: any, colunaClicada: any) => void;
  selecionarItems?: (itens: any[]) => void;
  colunaChave: keyof TItemTipoEvento;
  filtro?: Omit<TFiltrosListarTiposEvento, 'pagina_atual' | 'tamanho_pagina'>;
  id?: string;
  expandIcon?: any;
  expandedRowKeys?: Array<string | number>;
  expandedRowRender?: (item: any) => React.ReactNode;
  atualizarLista?: boolean;
}

export const ListaPaginada = ({
  filtro,
  colunaChave,
  colunas,
  onClick,
  multiSelecao,
  id,
  expandIcon,
  expandedRowKeys,
  expandedRowRender,
  atualizarLista,
  selecionarItems = () => { },
}: TListaPaginadaProps) => {

  const [carregando, setCarregando] = useState(false);
  const [total, setTotal] = useState(0);
  const [linhas, setLinhas] = useState<TItemTipoEvento[]>([]);
  const [linhasSelecionadas, setLinhasSelecionadas] = useState<number[]>([]);

  const paginacaoDefault = {
    defaultPageSize: 10,
    pageSize: 10,
    total: 0,
    showSizeChanger: true,
    pageSizeOptions: ['10', '20', '50', '100'],
    locale: { items_per_page: 'Linhas' },
    current: 1,
  };


  const [paginaAtual, setPaginaAtual] = useState(paginacaoDefault);

  const selecionaItems = (selecionadas: number[]) => {
    if (selecionarItems && linhas) {
      const items = linhas.filter(
        item => selecionadas?.indexOf(item[colunaChave] as number) >= 0
      );
      selecionarItems(items);
    }
  };

  const selecionar = (ids: number[]) => {
    setLinhasSelecionadas(ids);
    selecionaItems(ids);
  };

  const linhaBloqueada = (linha: TItemTipoEvento) => {
    return linha.possui_eventos;
  }

  const selecaoLinha: TableRowSelection<TItemTipoEvento> = {
    selectedRowKeys: linhasSelecionadas,
    onChange: (selectedRowKeys) => {
      selecionar(selectedRowKeys as number[]);
    },
    getCheckboxProps: (record) => ({
      disabled: linhaBloqueada(record),
    }),
    renderCell: (_, record, __, originNode) => {
      if (linhaBloqueada(record)) {
        return (
          <Tooltip title="Está associado a evento">
            <div>
              {originNode}
            </div>
          </Tooltip>
        );
      }

      return originNode;
    },
  };

  const selecionarLinha = (linha: TItemTipoEvento) => {
    if (linhaBloqueada(linha)) return;

    const chave = linha[colunaChave] as number;

    selecionar(
      linhasSelecionadas.includes(chave)
        ? linhasSelecionadas.filter(id => id !== chave)
        : [...linhasSelecionadas, chave],
    );
  };

  const clicarLinha = (row: any, colunaClicada: any) => {
    if (onClick) {
      onClick(row, colunaClicada);
    }
  };

  const filtrar = async () => {
    selecionar([]);
    setCarregando(true);

    try {
      const resposta = await tipoEventoService.listar({
        pagina_atual: paginaAtual.current,
        tamanho_pagina: paginaAtual.pageSize,
        descricao: filtro?.descricao as string,
        local_ocorrencia: filtro?.local_ocorrencia,
        letivo: filtro?.letivo,
      });

      const data = resposta.data;
      setLinhas([]);
      setTotal(data.total_itens);
      let items = data?.itens ?? [];
      setLinhas([...items]);
    } catch (error_) {
      exibirErrosApi(error_);
    } finally {
      setCarregando(false);
    }
  };

  const [filtroAnterior, setFiltroAnterior] = useState(filtro);
  if (filtro !== filtroAnterior) {
    setFiltroAnterior(filtro);
    setPaginaAtual(p => ({ ...p, current: 1 }));
  }

  useEffect(() => {
    void filtrar();
  }, [paginaAtual, filtro, atualizarLista]);

  const executaPaginacao = (pagina: typeof paginacaoDefault) => {
    const novaPagina = { ...paginaAtual, ...pagina };
    if (pagina.total < pagina.pageSize) {
      novaPagina.current = 1;
    }
    setPaginaAtual(novaPagina);
  };

  const onClickRow = (row: TItemTipoEvento, e: React.MouseEvent<HTMLTableRowElement>) => {
    const alvo = e.target as HTMLElement;
    const celulaSelecao = alvo.closest('.ant-table-selection-column');
    if (!celulaSelecao) return clicarLinha(row, e);
    if (alvo.closest('.ant-checkbox-wrapper')) return;
    selecionarLinha(row);
  }

  return (
    <div className="table-responsive lista-paginada">
      <Table
        id={id}
        className={multiSelecao ? '' : 'ocultar-coluna-multi-selecao'}
        rowKey={colunaChave}
        rowSelection={selecaoLinha}
        columns={colunas}
        dataSource={linhas}
        onRow={row => ({
          onClick: (e) => onClickRow(row, e),
        })}
        pagination={{ ...paginaAtual, total }}
        bordered
        size="middle"
        locale={{ emptyText: 'Sem dados' }}
        onHeaderRow={() => ({
          onClick: (e) => {
            const alvo = e.target as HTMLElement;
            const celula = alvo.closest('.ant-table-selection-column');
            if (!celula || alvo.closest('.ant-checkbox-wrapper')) return;

            celula.querySelector<HTMLInputElement>('.ant-checkbox-input')?.click();
          },
        })}
        onChange={(e) => executaPaginacao(e as typeof paginacaoDefault)}
        loading={carregando}
        expandable={{
          expandedRowRender,
          expandIcon,
          expandedRowKeys,
          showExpandColumn: false,
        }}
      />
    </div>
  );
};
