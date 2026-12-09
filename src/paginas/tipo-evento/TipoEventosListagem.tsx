import { ROTAS } from '~/core/constantes'
import { Col, Row } from 'antd';
import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Cabecalho } from '~/componentes/ui/Cabecalho';
import BotaoExcluirPadrao from '~/componentes/ui/BotaoExcluirPadrao';
import { Botao, BotaoVoltar } from '~/componentes/ui/Botao';
import { ListaPaginada } from '~/componentes/tipo-eventos/ListaPaginada';
import { SelectCampo } from '~/componentes/ui/SelectCampo';
import { confirmar, exibirErrosApi, sucesso, erro } from '~/core/config/alertas';
import { verificaSomenteConsulta } from '~/core/sessao';
import { useNavigate } from 'react-router-dom';
import { LISTA_LETIVO, LISTA_LOCAL_OCORRENCIA } from "./contants"
import type { RootState } from '~/types/redux';
import { tipoEventoService, type TFiltrosListarTiposEvento, type TLetivoTipoEvento, type TLocalOcorrenciaTipoEvento } from '~/services/tipoEventoService';

const ESPERA_BUSCA_DESCRICAO = 500;

type TTipoEventoSelecionado = {
  codigo_uuid: string;
  descricao: string;
  possui_eventos: boolean;
};

export const TipoEventosListagem = () => {
  const usuario = useSelector((state: RootState) => state.usuario);
  const navigate = useNavigate();
  const permissoesTela = usuario.permissoes?.[ROTAS.TIPO_EVENTOS];
  const [atualizarLista, setAtualizarLista] = useState(false);

  const [tipoEventoSelecionados, setTipoEventoSelecionados] = useState<TTipoEventoSelecionado[]>([]);
  const [filtro, setFiltro] = useState<Omit<TFiltrosListarTiposEvento, 'pagina_atual' | 'tamanho_pagina'>>({});

  const clicouBotaoVoltar = () => {
    navigate('/');
  };

  const clicouBotaoExcluir = async () => {
    const possuiEventos = tipoEventoSelecionados.some(tipo => tipo.possui_eventos);

    if (possuiEventos) {
      return erro('Não é possível excluir tipos de evento que estão associados a eventos.');
    }

    if (
      tipoEventoSelecionados &&
      tipoEventoSelecionados.length > 0 &&
      permissoesTela?.podeExcluir
    ) {
      const listaNomesExcluir = tipoEventoSelecionados.map(
        tipo => tipo.descricao
      );

      const textoListaNomesExcluir = listaNomesExcluir.join(', ');

      const confirmado = await confirmar(
        'Atenção',
        textoListaNomesExcluir,
        'Você tem certeza que deseja excluir estes itens?',
        'Excluir',
        'Cancelar',
        (
          <>
            <ul>
              {listaNomesExcluir.map((nome, index) => (
                <li key={`${index}-${nome}`}>{nome}</li>
              ))}
            </ul>

            <b>Você tem certeza que deseja excluir estes itens?</b>
          </>
        )
      );

      if (confirmado) {
        const codigosUUIDDeletar = tipoEventoSelecionados.map(tipo => tipo.codigo_uuid);

        try {
          await tipoEventoService.excluir({
            codigos_uuid: codigosUUIDDeletar,
          });

          sucesso('Tipos de evento deletados com sucesso!');

          setAtualizarLista(anterior => !anterior);
        } catch (error_) {
          exibirErrosApi(error_);
        }
      }
    }
  };

  useEffect(() => {
    verificaSomenteConsulta(permissoesTela);
  }, []);

  const clicouBotaoNovo = () => {
    if (permissoesTela?.podeIncluir)
      navigate(`${ROTAS.TIPO_EVENTOS}/novo`);
  };

  const clicouBotaoEditar = (tipoEvento: { codigo_uuid: number; }) => {
    if (permissoesTela?.podeAlterar)
      navigate(`${ROTAS.TIPO_EVENTOS}/editar/${tipoEvento.codigo_uuid}`);
  };

  const colunas = [
    {
      title: 'Tipo de Evento',
      dataIndex: 'descricao',
      className: 'text-left px-4',
    },
    {
      title: 'Local de ocorrência',
      dataIndex: 'local_ocorrencia',
      className: 'text-left px-4',
      render: (localOcorrencia: number) =>
        LISTA_LOCAL_OCORRENCIA?.filter?.(l => l?.valor === localOcorrencia)[0]
          ?.descricao ?? "-",
    },
    {
      title: 'Letivo',
      dataIndex: 'letivo',
      className: 'text-left px-4',
      render: (letivo: number) =>
        LISTA_LETIVO?.filter?.(l => l.valor === letivo)[0]?.descricao ?? "-",
    },
  ];

  const [localOcorrenciaSelecionado, setLocalOcorrenciaSelecionado] =
    useState<TLocalOcorrenciaTipoEvento | null>(null);

  const aoSelecionarLocalOcorrencia = (local: TLocalOcorrenciaTipoEvento) => {
    setLocalOcorrenciaSelecionado(local);
    setFiltro({ ...filtro, local_ocorrencia: local });
  };

  const [letivoSelecionado, setLetivoSelecionado] = useState<TLetivoTipoEvento | null>(null);

  const aoSelecionarLetivo = (letivo: TLetivoTipoEvento) => {
    setLetivoSelecionado(letivo);
    setFiltro({ ...filtro, letivo });
  };

  const [descricao, setDescricao] = useState<string>('');

  useEffect(() => {
    const espera = setTimeout(() => {
      setFiltro(anterior =>
        (anterior.descricao ?? '') === descricao ? anterior : { ...anterior, descricao }
      );
    }, ESPERA_BUSCA_DESCRICAO);

    return () => clearTimeout(espera);
  }, [descricao]);

  const aoSelecionarItems = (items: TTipoEventoSelecionado[]) => {
    setTipoEventoSelecionados(items);
  };

  return (
    <>
      <Cabecalho pagina="Tipo de eventos">
        <Row gutter={[8, 8]}>
          <Col>
            <BotaoVoltar onClick={() => clicouBotaoVoltar()} />
          </Col>
          <Col>
            <BotaoExcluirPadrao
              onClick={clicouBotaoExcluir}
              disabled={
                !permissoesTela?.podeExcluir ||
                (tipoEventoSelecionados && tipoEventoSelecionados.length < 1)
              }
            />
          </Col>
          <Col>
            <Botao
              id='SGP_BUTTON_NOVO'
              label="Novo"
              onClick={clicouBotaoNovo}
              disabled={!permissoesTela?.podeIncluir}
            />
          </Col>
        </Row>
      </Cabecalho>
      <section className="calendario-card">
        <div className="row mb-3 w-100 mx-auto">
          <div className="col-4 pl-0">
            <SelectCampo
              placeholder="Local de ocorrência"
              valueOption="valor"
              valueText="descricao"
              lista={LISTA_LOCAL_OCORRENCIA}
              onChange={(e) => {
                const numberValue = Number(e);
                aoSelecionarLocalOcorrencia(numberValue as TLocalOcorrenciaTipoEvento);
              }}
              value={localOcorrenciaSelecionado ? String(localOcorrenciaSelecionado) : ''}
              id='select-local-ocorrencia'
              allowClear
            />
          </div>
          <div className="col-3 p-0">
            <SelectCampo
              placeholder="Letivo"
              valueOption="valor"
              valueText="descricao"
              lista={LISTA_LETIVO}
              onChange={(e) => {
                const numberValue = Number(e);
                aoSelecionarLetivo(numberValue as TLetivoTipoEvento);
              }}
              value={letivoSelecionado ? String(letivoSelecionado) : ''}
              id='select-letivo'
              allowClear
            />
          </div>
          <div className="col-5 position-relative pr-0">
            <i className="icone icone-busca fa fa-search fa-lg bg-transparent position-absolute text-center" />
            <input
              className="search-input form-control form-control-lg"
              type="text"
              placeholder="Buscar por descrição..."
              onChange={(e) => setDescricao(e.target.value)}
              value={descricao}
            />
          </div>
        </div>

        <div style={{ marginTop: 20 }}>
          <ListaPaginada
            id="lista-tipo-eventos"
            colunaChave="codigo_uuid"
            colunas={colunas}
            filtro={filtro}
            onClick={clicouBotaoEditar}
            multiSelecao
            selecionarItems={aoSelecionarItems}
            atualizarLista={atualizarLista}
          />
        </div>
      </section>
    </>
  );
};
