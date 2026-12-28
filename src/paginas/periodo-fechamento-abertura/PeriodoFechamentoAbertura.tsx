import { useCallback, useEffect, useMemo, useState } from "react";
import { Col, Row } from "antd";
import { Formik, type FormikProps } from "formik";
import { useSelector } from "react-redux";
import { Auditoria } from "../../componentes/ui/Auditoria";
import { Botao, BotaoVoltar } from "../../componentes/ui/Botao";
import { Cabecalho } from "../../componentes/ui/Cabecalho";
import { CampoData } from "../../componentes/ui/CampoData";
import { Loader } from "../../componentes/ui/Loader";
import { SelectAutocomplete } from "../../componentes/ui/SelectAutocomplete";
import { confirmar, exibirErrosApi, sucesso } from "../../core/config/alertas";
import { ROTAS, ehCalendarioAnual, type TipoCalendario } from "../../core/constantes";
import { diasEntre, paraDia } from "../../core/datas";
import { useDestino } from "../../core/endereco";
import {
  aplicarDatasNoFechamento,
  type FechamentoAbertura,
  type FechamentoBimestre,
} from "../../core/regras/fechamentoAbertura";
import { verificaSomenteConsulta } from "../../core/sessao";
import { esquemaFechamentoAbertura } from "../../core/validacao/esquemaDatas";
import {
  errosCamposFechamento,
  periodoFechamentoService,
} from "../../services/periodoFechamentoService";
import type { RootState } from "../../types/redux";

type Formulario = FormikProps<Record<string, unknown>>;

const TEMPO_ESPERA_MILISEGUNDOS = 500;

const vazio = (): FechamentoAbertura => ({
  tipoCalendarioId: null,
  migrado: false,
  id: 0,
  ehRegistroExistente: false,
  fechamentosBimestres: [],
});

const chaveInicio = (bimestre: number) =>
  `bimestre${bimestre}InicioDoFechamento`;
const chaveFim = (bimestre: number) =>
  `bimestre${bimestre}FinalDoFechamento`;

const montarFormulario = (dados: FechamentoAbertura) => {
  const formulario: FechamentoAbertura = {
    ...dados,
    fechamentosBimestres: dados.fechamentosBimestres.map((item) => ({
      ...item,
    })),
  };
  formulario.fechamentosBimestres.forEach((item) => {
    formulario[chaveInicio(item.bimestre)] =
      paraDia(item.inicioDoFechamento) || "";
    formulario[chaveFim(item.bimestre)] =
      paraDia(item.finalDoFechamento) || "";
    item.inicioMinimo = paraDia(item.inicioMinimo);
    item.finalMaximo = paraDia(item.finalMaximo);
  });
  return formulario;
};

const primeiraMensagem = (falha: unknown) => {
  const mensagens = (
    falha as { response?: { data?: { mensagens?: string[] } } }
  )?.response?.data?.mensagens;
  return mensagens?.[0] || "Não foi possível consultar o período de fechamento.";
};

const PeriodoFechamentoAbertura = () => {
  const navigate = useDestino();
  const usuario = useSelector((state: RootState) => state.usuario);
  const permissoes = usuario.permissoes?.[ROTAS.PERIODO_FECHAMENTO_ABERTURA];
  const podeConsultar = !!permissoes?.podeConsultar;
  const [somenteConsulta, setSomenteConsulta] = useState(false);
  const [lista, setLista] = useState<TipoCalendario[]>([]);
  const [textoBusca, setTextoBusca] = useState("");
  const [pesquisa, setPesquisa] = useState("");
  const [carregandoTipos, setCarregandoTipos] = useState(false);
  const [processando, setProcessando] = useState(false);
  const [descricao, setDescricao] = useState("");
  const [calendario, setCalendario] = useState<TipoCalendario | null>(null);
  const [modoEdicao, setModoEdicao] = useState(false);
  const [consultaCarregada, setConsultaCarregada] = useState(false);
  const [erroConsulta, setErroConsulta] = useState("");
  const [fechamento, setFechamento] = useState<FechamentoAbertura>(vazio());
  const [registroMigrado, setRegistroMigrado] = useState(false);
  const [auditoria, setAuditoria] = useState<FechamentoAbertura>(vazio());

  const anual = ehCalendarioAnual(calendario);
  const existente =
    fechamento.ehRegistroExistente ?? Number(fechamento.id || 0) > 0;
  const podeEditar =
    podeConsultar &&
    consultaCarregada &&
    !erroConsulta &&
    !somenteConsulta &&
    !!(existente ? permissoes?.podeAlterar : permissoes?.podeIncluir);
  const desabilitarCampos = !podeEditar || processando;
  const validacoes = useMemo(
    () => esquemaFechamentoAbertura(anual),
    [anual],
  );

  useEffect(() => {
    setSomenteConsulta(verificaSomenteConsulta(permissoes));
  }, [permissoes]);

  useEffect(() => {
    const espera = setTimeout(
      () => setPesquisa(textoBusca),
      TEMPO_ESPERA_MILISEGUNDOS,
    );
    return () => clearTimeout(espera);
  }, [textoBusca]);

  useEffect(() => {
    let ativo = true;
    if (!podeConsultar) {
      setLista([]);
      return;
    }
    setCarregandoTipos(true);
    periodoFechamentoService
      .listarCalendariosAbrangencia(pesquisa)
      .then((dados) => {
        if (ativo) setLista(dados);
      })
      .catch((error) => {
        if (ativo) exibirErrosApi(error, usuario.logado);
      })
      .finally(() => {
        if (ativo) setCarregandoTipos(false);
      });
    return () => {
      ativo = false;
    };
  }, [pesquisa, podeConsultar, usuario.logado]);

  const limpar = useCallback(() => {
    setFechamento(vazio());
    setRegistroMigrado(false);
    setAuditoria(vazio());
    setConsultaCarregada(false);
  }, []);

  const carregar = useCallback(async () => {
    setModoEdicao(false);
    setErroConsulta("");
    if (!calendario || !podeConsultar) {
      limpar();
      return;
    }
    setProcessando(true);
    setConsultaCarregada(false);
    try {
      const dados = await periodoFechamentoService.obterPorTipoCalendario(
        calendario.id,
      );
      const formulario = montarFormulario(dados);
      setFechamento(formulario);
      setRegistroMigrado(!!dados.migrado);
      setAuditoria(dados);
      setConsultaCarregada(true);
    } catch (error) {
      limpar();
      setErroConsulta(primeiraMensagem(error));
      exibirErrosApi(error, usuario.logado);
    } finally {
      setProcessando(false);
    }
  }, [calendario, limpar, podeConsultar, usuario.logado]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const selecionar = (texto: string, escolheu: boolean) => {
    setDescricao(texto);
    setErroConsulta("");
    if (escolheu) {
      setCalendario(
        lista.find((item) => item.descricao === texto) || null,
      );
    } else if (texto !== calendario?.descricao) {
      setCalendario(null);
      limpar();
    }
  };

  const salvar = async (form: Formulario, voltar: boolean) => {
    if (!calendario || !podeEditar) return;
    const payload = aplicarDatasNoFechamento({
      ...(form.values as FechamentoAbertura),
      tipoCalendarioId: calendario.id,
      fechamentosBimestres: (
        (form.values.fechamentosBimestres as FechamentoBimestre[]) || []
      ).map((item) => ({ ...item })),
    });
    setProcessando(true);
    try {
      const dados = await periodoFechamentoService.salvar(payload);
      const formulario = montarFormulario(dados);
      setFechamento(formulario);
      setAuditoria(dados);
      setRegistroMigrado(!!dados.migrado);
      setConsultaCarregada(true);
      setModoEdicao(false);
      sucesso("Períodos salvos com sucesso.");
      if (voltar) navigate("/");
    } catch (error) {
      form.setErrors(errosCamposFechamento(error));
      exibirErrosApi(error, usuario.logado);
    } finally {
      setProcessando(false);
    }
  };

  const validarESalvar = async (form: Formulario, voltar = false) => {
    if (!podeEditar || processando) return;
    setModoEdicao(true);
    Object.keys(form.values).forEach((campo) =>
      form.setFieldTouched(campo, true, false),
    );
    const erros = await form.validateForm();
    if (Object.keys(erros).length === 0) await salvar(form, voltar);
  };

  const voltar = async (form: Formulario) => {
    if (!modoEdicao) {
      navigate("/");
      return;
    }
    const confirmou = await confirmar(
      "Atenção",
      "",
      "Suas alterações não foram salvas, deseja salvar agora?",
      "Sim",
      "Não",
    );
    if (confirmou) await validarESalvar(form, true);
    else navigate("/");
  };

  const cancelar = async (form: Formulario) => {
    if (!modoEdicao || processando) return;
    const confirmou = await confirmar(
      "Atenção",
      "Você não salvou as informações preenchidas.",
      "Deseja realmente cancelar as alterações?",
    );
    if (confirmou) {
      form.resetForm();
      setModoEdicao(false);
    }
  };

  return (
    <Loader loading={processando}>
      <Formik
        enableReinitialize
        initialValues={fechamento as unknown as Record<string, unknown>}
        validationSchema={validacoes}
        onSubmit={() => undefined}
      >
        {(form) => (
          <>
            <Cabecalho pagina="Período de Fechamento (Abertura)">
              <BotaoVoltar onClick={() => void voltar(form)} />
              <Botao
                id="SGP_BUTTON_CANCELAR"
                label="Cancelar"
                disabled={!podeEditar || !modoEdicao || processando}
                onClick={() => void cancelar(form)}
              />
              <Botao
                id="SGP_BUTTON_ALTERAR_CADASTRAR"
                label={existente ? "Alterar" : "Cadastrar"}
                disabled={
                  !podeEditar ||
                  processando ||
                  (existente && !modoEdicao) ||
                  !descricao
                }
                onClick={() => void validarESalvar(form)}
              />
            </Cabecalho>
            <section className="calendario-card" aria-busy={processando}>
              <div className="linha-filtros-reversa">
                <div style={{ width: "100%", maxWidth: 420 }}>
                  <SelectAutocomplete
                    id="tipoCalendarioId"
                    label="Calendário"
                    labelRequired
                    placeholder="Selecione um tipo de calendário"
                    lista={lista}
                    value={descricao}
                    carregando={carregandoTipos}
                    disabled={!podeConsultar || processando}
                    temErro={modoEdicao && !calendario}
                    mensagemErro="Campo obrigatório"
                    onSelect={(texto) => selecionar(texto, true)}
                    onChange={(texto) => selecionar(texto, false)}
                    handleSearch={setTextoBusca}
                  />
                </div>
                {registroMigrado && (
                  <div className="registro-migrado">Registro Migrado</div>
                )}
              </div>
              {!podeConsultar && (
                <output style={{ display: "block" }}>
                  Você não tem permissão para consultar períodos de fechamento.
                </output>
              )}
              {!!erroConsulta && (
                <output role="alert" style={{ display: "block" }}>
                  {erroConsulta}
                </output>
              )}
              {fechamento.fechamentosBimestres.map((item, indice) => (
                <Row
                  gutter={[16, 16]}
                  key={`${item.bimestre}-${indice}`}
                  style={{ marginTop: 12 }}
                  role="group"
                  aria-label={`${item.bimestre}º Bimestre`}
                >
                  <Col xs={24} md={12}>
                    <div className="caixa-bimestre">
                      {item.bimestre}° Bimestre
                    </div>
                  </Col>
                  <Col xs={24} md={6}>
                    <CampoData
                      form={form}
                      name={chaveInicio(item.bimestre)}
                      placeholder="Início do Bimestre"
                      desabilitado={desabilitarCampos}
                      diasParaHabilitar={diasEntre(
                        item.inicioMinimo,
                        item.finalMaximo,
                      )}
                      onChange={() => setModoEdicao(true)}
                    />
                  </Col>
                  <Col xs={24} md={6}>
                    <CampoData
                      form={form}
                      name={chaveFim(item.bimestre)}
                      placeholder="Fim do Bimestre"
                      desabilitado={desabilitarCampos}
                      diasParaHabilitar={diasEntre(
                        item.inicioMinimo,
                        item.finalMaximo,
                      )}
                      onChange={() => setModoEdicao(true)}
                    />
                  </Col>
                </Row>
              ))}
              {calendario && existente && auditoria.criadoEm && (
                <Auditoria
                  criadoEm={auditoria.criadoEm}
                  criadoPor={auditoria.criadoPor}
                  criadoRf={auditoria.criadoRF}
                  alteradoPor={auditoria.alteradoPor}
                  alteradoEm={auditoria.alteradoEm}
                  alteradoRf={auditoria.alteradoRF}
                  utilizarUTC={false}
                />
              )}
            </section>
          </>
        )}
      </Formik>
    </Loader>
  );
};

export default PeriodoFechamentoAbertura;
