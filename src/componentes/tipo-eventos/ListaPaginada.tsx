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
  disabledCheckboxRow?: (item: any) => boolean;
  expandIcon?: any;
  expandedRowKeys?: Array<string | number>;
  expandedRowRender?: (item: any) => React.ReactNode;
  limparDados?: boolean;
  idsMockadosDeletados: number[];
}

export const ListaPaginada = ({
  filtro,
  colunaChave,
  colunas,
  onClick,
  multiSelecao,
  id,
  disabledCheckboxRow,
  expandIcon,
  expandedRowKeys,
  expandedRowRender,
  limparDados,
  idsMockadosDeletados = [],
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

  useEffect(() => {
    if (limparDados) {
      setLinhas([]);
      setCarregando(false);
      setTotal(0);
      setLinhasSelecionadas([]);
      setPaginaAtual({ ...paginacaoDefault });
    }
  }, [limparDados]);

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

  const selecaoLinha: TableRowSelection<TItemTipoEvento> = {
    selectedRowKeys: linhasSelecionadas,
    onChange: (selectedRowKeys) => {
      selecionar(selectedRowKeys as number[]);
    },
    getCheckboxProps: (record) => ({
      disabled: record.local_ocorrencia === 2,
    }),
    renderCell: (_, record, __, originNode) => {
      if (record.local_ocorrencia === 2) {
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

  const selecionarLinha = (linha: any) => {
    if (disabledCheckboxRow?.(linha)) return;

    let selecionadas = [...linhasSelecionadas];
    if (selecionadas?.indexOf(linha[colunaChave]) >= 0) {
      selecionadas.splice(selecionadas.indexOf(linha[colunaChave]), 1);
    } else if (multiSelecao) {
      selecionadas.push(linha[colunaChave]);
    } else {
      selecionadas = [];
      selecionadas.push(linha[colunaChave]);
    }
    setLinhasSelecionadas(selecionadas);
    selecionaItems(selecionadas);
  };

  const clicarLinha = (row: any, colunaClicada: any) => {
    if (onClick) {
      onClick(row, colunaClicada);
    }
  };

  const filtrar = async () => {
    if (carregando) return;
    let statusCode = 0;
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
      statusCode = resposta.status;
      setLinhas([]);
      setTotal(data.total_itens);
      let items = data?.itens ?? [];
      setLinhas([...items]);
    } catch (error_) {
      if (statusCode !== 200) {
        exibirErrosApi(error_);
      }
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    if (!limparDados) {
      filtrar();
    }
  }, [limparDados, paginaAtual]);

  useEffect(() => {
    const novaPagina = { ...paginaAtual };
    novaPagina.current = 1;
    setPaginaAtual(novaPagina);
  }, [filtro, idsMockadosDeletados]);

  const executaPaginacao = (pagina: typeof paginacaoDefault) => {
    const novaPagina = { ...paginaAtual, ...pagina };
    if (pagina.total < pagina.pageSize) {
      novaPagina.current = 1;
    }
    setPaginaAtual(novaPagina);
  };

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
          onClick: (e) => {
            const alvo = e.target as HTMLElement;
            const celulaSelecao = alvo.closest('.ant-table-selection-column');
            if (!celulaSelecao) return clicarLinha(row, e);
            if (alvo.closest('.ant-checkbox-wrapper')) return;
            selecionarLinha(row);
          }
        })}
        pagination={{ ...paginaAtual, total }}
        bordered
        size="middle"
        locale={{ emptyText: 'Sem dados' }}
        onHeaderRow={() => {
          return {
            onClick: colunaClicada => {
              if (
                colunaClicada?.currentTarget?.className === 'ant-table-selection-column'
              ) {
                const checkboxSelecionarTodos = document
                  .getElementsByClassName('ant-table-selection')[0]
                  .getElementsByClassName('ant-checkbox-wrapper')[0]
                  .getElementsByClassName('ant-checkbox')[0]
                  .getElementsByClassName('ant-checkbox-input')[0] as HTMLInputElement;

                if (checkboxSelecionarTodos) checkboxSelecionarTodos.click();
              }
            },
          };
        }}
        onChange={(e) => executaPaginacao(e as typeof paginacaoDefault)}
        loading={carregando}
        // expandIconAsCell={false}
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
