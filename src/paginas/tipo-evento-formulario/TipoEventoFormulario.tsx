import { ROTAS } from '~/core/constantes';
import { Col, Radio, Row, Spin } from 'antd';
import { Form, Formik, type FormikProps } from 'formik';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Auditoria, type TAuditoria } from '~/componentes/ui/Auditoria';
import { Label } from '~/componentes/ui/Label';
import { Cabecalho } from '~/componentes/ui/Cabecalho';
import BotaoExcluirPadrao from '~/componentes/ui/BotaoExcluirPadrao';
import { BotaoVoltar, Botao } from '~/componentes/ui/Botao';
import { CampoTexto, type TFormulario } from '~/componentes/ui/CampoTexto';
import { SelectCampo } from '~/componentes/ui/SelectCampo';
import { definirBreadcrumbManual } from '~/core/sessao';
import { confirmar, exibirErrosApi, sucesso } from '~/core/config/alertas';
import { tipoEventoService, type TDadosFormularioTipoEvento } from '~/services/tipoEventoService';
import { LISTA_LETIVO, LISTA_LOCAL_OCORRENCIA } from '~/paginas/tipo-evento/contants';
import { TipoEventoValidadorFormulario } from './validador-formulario';
import { textoDoCampo } from '~/core/utils';

export type TFormFormik = FormikProps<Record<string, unknown>>;
type TValoresIniciaisFormulario = Partial<TDadosFormularioTipoEvento>;

const VALORES_INICIAIS: TValoresIniciaisFormulario = {
  descricao: '',
  letivo: undefined,
  local_ocorrencia: undefined,
  concomitancia: true,
  tipo_data: 1,
  dependencia: true,
  ativo: true,
}

export const TipoEventosFormulario = () => {
  const navigate = useNavigate();
  const paramsRoute = useParams();
  const location = useLocation();

  const codigoUUIDTipoEvento = paramsRoute?.codigo_uuid;

  const [valoresIniciais, setValoresIniciais] = useState<TValoresIniciaisFormulario>({});
  const [dadosTipoEvento, setDadosTipoEvento] = useState<TValoresIniciaisFormulario>(VALORES_INICIAIS);
  const [modoEdicao, setModoEdicao] = useState(false);
  const [inseridoAlterado, setInseridoAlterado] = useState<TAuditoria>({});
  const [carregando, setCarregando] = useState(false);

  const [possuiEventos, setPossuiEventos] = useState(false);

  const obtemTipoEventoPorCodigoUUID = async (codigoUUID: string) => {
    setCarregando(true);

    try {
      const resposta = await tipoEventoService.obtemPorCodigoUUID({ codigo_uuid: codigoUUID });
      const dadosResposta = resposta.data;

      if (!dadosResposta) {
        navigate(ROTAS.TIPO_EVENTOS);
        return;
      }

      const dadosFormatados: TDadosFormularioTipoEvento = {
        descricao: dadosResposta.descricao,
        letivo: dadosResposta.letivo,
        local_ocorrencia: dadosResposta.local_ocorrencia,
        concomitancia: dadosResposta.concomitancia,
        tipo_data: dadosResposta.tipo_data,
        dependencia: dadosResposta.dependencia,
        ativo: dadosResposta.ativo,
      };

      setDadosTipoEvento(dadosFormatados);
      setInseridoAlterado({
        alteradoEm: dadosResposta.alterado_em,
        alteradoPor: dadosResposta.alterado_por,
        alteradoRf: dadosResposta.alterado_rf,
        criadoEm: dadosResposta.criado_em,
        criadoPor: dadosResposta.criado_por,
        criadoRf: dadosResposta.criado_rf,
      });
      setPossuiEventos(dadosResposta.possui_eventos);
      setValoresIniciais({ ...dadosFormatados });
    } catch (error) {
      exibirErrosApi(error);
      navigate(ROTAS.TIPO_EVENTOS);
      return;
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    if (codigoUUIDTipoEvento) {
      void obtemTipoEventoPorCodigoUUID(codigoUUIDTipoEvento);
    }
  }, [codigoUUIDTipoEvento]);

  useEffect(() => {
    if (codigoUUIDTipoEvento) {
      definirBreadcrumbManual(
        location.pathname,
        'Alteração de Tipo de Eventos',
        `${ROTAS.TIPO_EVENTOS}`
      );
    }
  }, [codigoUUIDTipoEvento, location]);

  const resetarTela = (form: TFormFormik) => {
    if (codigoUUIDTipoEvento) {
      form.resetForm();
      setDadosTipoEvento({ ...valoresIniciais });
    } else {
      form.resetForm();
      setDadosTipoEvento(VALORES_INICIAIS);
    }
    setModoEdicao(false);
  };

  const clicouBotaoCancelar = async (form: TFormFormik) => {
    const confirmou = await confirmar(
      'Atenção',
      'Você não salvou as informações preenchidas.',
      'Deseja realmente cancelar as alterações?'
    );
    if (confirmou) {
      resetarTela(form);
    }
  };

  const clicouBotaoExcluir = async () => {
    if (codigoUUIDTipoEvento && !possuiEventos) {
      const confirmado = await confirmar(
        'Excluir tipo de evento',
        '',
        'Deseja realmente excluir este tipo de evento?',
        'Excluir',
        'Cancelar',
      );
      if (confirmado) {
        try {
          await tipoEventoService.excluir({
            codigos_uuid: [codigoUUIDTipoEvento],
          });

          sucesso('Tipo de evento deletado com sucesso!');
          navigate(ROTAS.TIPO_EVENTOS);
        } catch (error_) {
          exibirErrosApi(error_);
        }
      }
    }
  };

  const clicouBotaoCadastrar = async (form: TFormFormik) => {
    await form.validateForm().then(() => form.handleSubmit());
  };

  const clicouBotaoVoltar = async (form: TFormFormik) => {
    if (modoEdicao) {
      const confirmado = await confirmar(
        'Atenção',
        '',
        'Suas alterações não foram salvas, deseja salvar agora?'
      );
      if (confirmado) {
        await clicouBotaoCadastrar(form);
      } else {
        navigate(ROTAS.TIPO_EVENTOS);
      }
    } else {
      navigate(ROTAS.TIPO_EVENTOS);
    }
  };

  const enviarFormularioTipoEvento = async (dados: Record<string, unknown>) => {
    setCarregando(true);

    try {
      const dadosValidados = TipoEventoValidadorFormulario.formatar(dados);

      if (codigoUUIDTipoEvento) {
        await tipoEventoService.atualizar({
          codigo_uuid: codigoUUIDTipoEvento,
          dados: dadosValidados
        });
      } else {
        await tipoEventoService.cadastrar(dadosValidados);
      }

      sucesso(
        `Tipo de evento ${codigoUUIDTipoEvento ? 'atualizado' : 'cadastrado'
        } com sucesso!`
      );
      navigate(ROTAS.TIPO_EVENTOS);
    } catch (error) {
      exibirErrosApi(error);
      return;
    } finally {
      setCarregando(false);
    }
  };

  return (
    <Formik
      enableReinitialize
      initialValues={dadosTipoEvento}
      onSubmit={enviarFormularioTipoEvento}
      validationSchema={TipoEventoValidadorFormulario.esquema}
      validateOnBlur={false}
      validateOnChange={false}
    >
      {(form: TFormulario) => {
        const alterar = (campo: keyof TDadosFormularioTipoEvento, valor: string | number | boolean) => {
          void form.setFieldValue(campo, valor);
          void form.setFieldTouched(campo, true, false);
          setModoEdicao(true);
        };

        return (
          <>
            <Cabecalho
              pagina={`${codigoUUIDTipoEvento ? 'Alteração' : 'Cadastro'
                } de Tipo de Eventos`}
            >
              <Row gutter={[8, 8]}>
                <Col>
                  <BotaoVoltar onClick={() => clicouBotaoVoltar(form)} />
                </Col>
                <Col>
                  <Botao
                    id="SGP_BUTTON_CANCELAR"
                    label="Cancelar"
                    onClick={() => clicouBotaoCancelar(form)}
                    disabled={!modoEdicao}
                  />
                </Col>
                <Col>
                  <BotaoExcluirPadrao
                    disabled={possuiEventos || !codigoUUIDTipoEvento}
                    onClick={clicouBotaoExcluir}
                  />
                </Col>
                <Col>
                  <Botao
                    id="SGP_BUTTON_ALTERAR_CADASTRAR"
                    label={codigoUUIDTipoEvento ? 'Alterar' : 'Cadastrar'}
                    onClick={() => clicouBotaoCadastrar(form)}
                    disabled={!!codigoUUIDTipoEvento && !modoEdicao}
                  />
                </Col>
              </Row>
            </Cabecalho>

            <section className="calendario-card">
              {
                carregando ?
                  <div className="d-flex justify-content-center align-items-center">
                    <Spin />
                  </div> :
                  <>
                    <div>
                      <Form>
                        <div className="div-tipo-evento-formulario row mb-4">
                          <div className="col-6">
                            <CampoTexto
                              form={form}
                              name="descricao"
                              id="descricao"
                              maxlength={100}
                              placeholder="Nome do evento"
                              desabilitado={possuiEventos}
                              label="Nome do tipo de evento"
                              labelRequired
                              rows={1}
                              onChange={() => setModoEdicao(true)}
                              tipo="input"
                            />
                          </div>
                          <div className="div-tipo-evento-formulario col-4">
                            <SelectCampo
                              id="local_ocorrencia"
                              placeholder="Local de ocorrência"
                              valueOption="valor"
                              valueText="descricao"
                              lista={LISTA_LOCAL_OCORRENCIA}
                              value={textoDoCampo(form.values.local_ocorrencia)}
                              erro={form.errors.local_ocorrencia as string | undefined}
                              onChange={(valor) => {
                                if (typeof valor === "string") alterar("local_ocorrencia", valor);
                              }}
                              disabled={possuiEventos}
                              label="Local de ocorrência"
                              labelRequired
                            />
                          </div>
                          <div className="div-tipo-evento-formulario col-2">
                            <SelectCampo
                              id="letivo"
                              placeholder="Tipo"
                              valueOption="valor"
                              valueText="descricao"
                              lista={LISTA_LETIVO}
                              value={textoDoCampo(form.values.letivo)}
                              erro={form.errors.letivo as string | undefined}
                              onChange={(valor) => {
                                if (typeof valor === "string") alterar("letivo", valor);
                              }}
                              disabled={possuiEventos}
                              label="Letivo"
                              labelRequired
                            />
                          </div>
                        </div>
                        <div className="div-tipo-evento-formulario row">
                          <div className="div-tipo-evento-formulario col-3">
                            <Label control="concomitancia" isRequired text="Permite concomitância" />
                          </div>
                          <div className="div-tipo-evento-formulario col-3">
                            <Label control="tipo_data" isRequired text="Tipo de data" />
                          </div>
                          <div className="div-tipo-evento-formulario col-3">
                            <Label control="dependencia" isRequired text="Dependência" />
                          </div>
                          <div className="div-tipo-evento-formulario col-3">
                            <Label control="situacao" isRequired text="Situação" />
                          </div>
                        </div>
                        <div className="div-tipo-evento-formulario row">
                          <div className="div-tipo-evento-formulario col-3">
                            <Radio.Group
                              value={form.values.concomitancia}
                              onChange={(evento) => alterar("concomitancia", evento.target.value)}
                              disabled={possuiEventos}
                            >
                              <div className="div-tipo-evento-formulario form-check form-check-inline">
                                <Radio value>Sim</Radio>
                              </div>
                              <div className="div-tipo-evento-formulario form-check form-check-inline">
                                <Radio value={false}>Não</Radio>
                              </div>
                            </Radio.Group>
                          </div>
                          <div className="div-tipo-evento-formulario col-3">
                            <Radio.Group
                              value={form.values.tipo_data}
                              onChange={(evento) => alterar("tipo_data", evento.target.value)}
                              disabled={possuiEventos}
                            >
                              <div className="div-tipo-evento-formulario form-check form-check-inline">
                                <Radio value={1}>Única</Radio>
                              </div>
                              <div className="div-tipo-evento-formulario form-check form-check-inline">
                                <Radio value={2}>Início e fim</Radio>
                              </div>
                            </Radio.Group>
                          </div>
                          <div className="div-tipo-evento-formulario col-3">
                            <Radio.Group
                              value={form.values.dependencia}
                              onChange={(evento) => alterar("dependencia", evento.target.value)}
                              disabled={possuiEventos}
                            >
                              <div className="div-tipo-evento-formulario form-check form-check-inline">
                                <Radio value>Sim</Radio>
                              </div>
                              <div className="div-tipo-evento-formulario form-check form-check-inline">
                                <Radio value={false}>Não</Radio>
                              </div>
                            </Radio.Group>
                          </div>
                          <div className="div-tipo-evento-formulario col-3">
                            <Radio.Group
                              value={form.values.ativo}
                              onChange={(evento) => alterar("ativo", evento.target.value)}
                            >
                              <div className="div-tipo-evento-formulario form-check form-check-inline">
                                <Radio value>Ativo</Radio>
                              </div>
                              <div className="div-tipo-evento-formulario form-check form-check-inline">
                                <Radio value={false}>Inativo</Radio>
                              </div>
                            </Radio.Group>
                          </div>
                        </div>
                      </Form>
                    </div>
                    <Auditoria
                      {...inseridoAlterado}
                      utilizarUTC={false}
                    />
                  </>
              }
            </section>
          </>
        )
      }}
    </Formik>
  );
};
