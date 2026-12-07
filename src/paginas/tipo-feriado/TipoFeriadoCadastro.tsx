import { Radio } from "antd";
import type { Dayjs } from "dayjs";
import { Formik, type FormikProps } from "formik";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import * as Yup from "yup";
import { Auditoria } from "../../componentes/ui/Auditoria";
import { Botao, BotaoVoltar } from "../../componentes/ui/Botao";
import BotaoExcluirPadrao from "../../componentes/ui/BotaoExcluirPadrao";
import { Cabecalho } from "../../componentes/ui/Cabecalho";
import { CampoData } from "../../componentes/ui/CampoData";
import { CampoTexto } from "../../componentes/ui/CampoTexto";
import { Loader } from "../../componentes/ui/Loader";
import { SelectCampo } from "../../componentes/ui/SelectCampo";
import { useAcesso } from "../../core/acesso/useAcesso";
import { confirmar, exibirErrosApi, sucesso } from "../../core/config/alertas";
import { ROTAS } from "../../core/constantes";
import { paraDia } from "../../core/datas";
import { useDestino, useRotaCalendario } from "../../core/endereco";
import { definirBreadcrumbManual, verificaSomenteConsulta } from "../../core/sessao";
import {
  ABRANGENCIAS_FERIADO,
  TAMANHO_NOME_FERIADO,
  TIPO_FERIADO_FIXO,
  TIPOS_FERIADO,
  caiEm29DeFevereiro,
  campoDaRecusa,
  dataFeriadoParaCampo,
  dataFeriadoParaEnvio,
  ehNaoEncontrado,
  ehRecusaDeAcesso,
} from "../../core/tipoFeriado";
import type {
  AbrangenciaFeriado,
  DadosTipoFeriado,
  TipoFeriado,
  TipoFeriadoDetalhe,
} from "../../core/tipoFeriado";
import { tipoFeriadoService } from "../../services/tipoFeriadoService";
import type { RootState } from "../../types/redux";
import { CONFIRMACAO_EXCLUSAO } from "./confirmacao";
import "./tipo-feriado.css";

type ValoresTipoFeriado = {
  nome: string;
  abrangencia: string;
  tipo: TipoFeriado;
  dataFeriado: Dayjs | null | "";
  ativo: boolean;
};
type Formulario = FormikProps<Record<string, unknown>>;
type Carga = "carregando" | "pronto" | "nao-encontrado" | "falha";

const VALORES_NOVO: ValoresTipoFeriado = {
  nome: "",
  abrangencia: "",
  tipo: TIPO_FERIADO_FIXO,
  dataFeriado: null,
  ativo: true,
};
const CAMPOS = ["nome", "abrangencia", "tipo", "dataFeriado", "ativo"] as const;
const ID_DO_CAMPO: Partial<Record<(typeof CAMPOS)[number], string>> = {
  nome: "tipo-feriado-nome",
  abrangencia: "tipo-feriado-abrangencia",
  dataFeriado: "dataFeriado",
};
const OPCOES_ABRANGENCIA = ABRANGENCIAS_FERIADO.map(({ value, label }) => ({ value, label }));
const OPCOES_TIPO = TIPOS_FERIADO.map(({ value, label }) => ({ value, label }));
const OPCOES_SITUACAO = [
  { value: true, label: "Ativo" },
  { value: false, label: "Inativo" },
];

const validacoes = Yup.object({
  nome: Yup.string()
    .trim()
    .required("Nome obrigatório")
    .max(TAMANHO_NOME_FERIADO, `Máximo ${TAMANHO_NOME_FERIADO} caracteres`),
  abrangencia: Yup.string().required("Abrangência obrigatória"),
  tipo: Yup.number().required("Tipo obrigatório"),
  dataFeriado: Yup.mixed()
    .nullable()
    .test("obrigatoria", "Data obrigatória", (valor) => !!paraDia(valor))
    .test("fixo-sem-29-fevereiro", "Feriado fixo não pode ser em 29/02", function (valor) {
      return this.parent.tipo !== TIPO_FERIADO_FIXO || !caiEm29DeFevereiro(paraDia(valor));
    }),
  ativo: Yup.boolean().required("Situação obrigatória"),
});

const valoresDoDetalhe = (detalhe: TipoFeriadoDetalhe): ValoresTipoFeriado => ({
  nome: detalhe.nome,
  abrangencia: String(detalhe.abrangencia),
  tipo: detalhe.tipo,
  dataFeriado: dataFeriadoParaCampo(detalhe.dataFeriado, detalhe.tipo),
  ativo: detalhe.ativo,
});

const montarDados = (valores: ValoresTipoFeriado): DadosTipoFeriado => ({
  nome: valores.nome.trim(),
  abrangencia: Number(valores.abrangencia) as AbrangenciaFeriado,
  tipo: valores.tipo,
  dataFeriado: dataFeriadoParaEnvio(paraDia(valores.dataFeriado) as Dayjs, valores.tipo),
  ativo: valores.ativo,
});

type Opcao<T> = { value: T; label: string };

const GrupoOpcoes = <T extends number | boolean>({
  id,
  rotulo,
  opcoes,
  valor,
  desabilitado,
  onChange,
}: {
  id: string;
  rotulo: string;
  opcoes: Opcao<T>[];
  valor: T;
  desabilitado: boolean;
  onChange: (valor: T) => void;
}) => (
  <div>
    <span className="campo-label" id={`${id}-rotulo`}>
      {rotulo}
      <span className="campo-obrigatorio">*</span>
    </span>
    <div role="radiogroup" aria-labelledby={`${id}-rotulo`}>
      <Radio.Group
        value={valor}
        disabled={desabilitado}
        onChange={(evento) => onChange(evento.target.value as T)}
      >
        {opcoes.map((opcao) => (
          <Radio key={String(opcao.value)} value={opcao.value}>
            {opcao.label}
          </Radio>
        ))}
      </Radio.Group>
    </div>
  </div>
);

const TipoFeriadoCadastro = () => {
  const navigate = useDestino();
  const { caminho, id } = useRotaCalendario();
  const usuario = useSelector((state: RootState) => state.usuario);
  const permissoes = useAcesso(ROTAS.TIPO_FERIADO);
  const idFeriado = id ?? null;
  const novo = idFeriado === null;
  const podeConsultar = permissoes.podeConsultar;
  const semConsulta = !novo && !podeConsultar;
  const podeSalvar = novo ? permissoes.podeIncluir : podeConsultar && permissoes.podeAlterar;
  const podeExcluir = !novo && podeConsultar && permissoes.podeExcluir;
  const [detalhe, setDetalhe] = useState<TipoFeriadoDetalhe | null>(null);
  const [carga, setCarga] = useState<Carga>(novo ? "pronto" : "carregando");
  const [tentativa, setTentativa] = useState(0);
  const [salvando, setSalvando] = useState(false);
  const salvandoAgora = useRef(false);

  useEffect(() => {
    verificaSomenteConsulta(permissoes);
  }, [permissoes]);

  useEffect(() => {
    if (!novo) definirBreadcrumbManual(caminho, "Alterar Tipo de Feriado", ROTAS.TIPO_FERIADO);
  }, [novo, caminho]);

  useEffect(() => {
    if (idFeriado === null || !podeConsultar) return;
    let ativo = true;
    setCarga("carregando");
    tipoFeriadoService
      .obter(idFeriado)
      .then((dados) => {
        if (!ativo) return;
        setDetalhe(dados);
        setCarga("pronto");
      })
      .catch((error_) => {
        if (!ativo) return;
        // Nas recusas de acesso, o motivo vem do backend.
        if (ehRecusaDeAcesso(error_)) exibirErrosApi(error_, usuario.logado);
        setCarga(ehNaoEncontrado(error_) ? "nao-encontrado" : "falha");
      });
    return () => {
      ativo = false;
    };
  }, [idFeriado, podeConsultar, tentativa, usuario.logado]);

  const valoresIniciais = useMemo(
    () => (detalhe ? valoresDoDetalhe(detalhe) : VALORES_NOVO),
    [detalhe]
  );
  const bloqueado = !!detalhe?.possuiEventos;
  const desabilitado = !podeSalvar || bloqueado || salvando;
  const carregando = carga === "carregando" && !semConsulta;
  const exibeFormulario = !semConsulta && carga === "pronto";
  const acaoSalvar = novo ? "cadastrar" : "alterar";
  let avisoPermissao = "";
  if (semConsulta) avisoPermissao = "Você não tem permissão para consultar tipos de feriado.";
  else if (!podeSalvar && exibeFormulario) {
    avisoPermissao = `Você não tem permissão para ${acaoSalvar} tipos de feriado.`;
  }

  const voltarParaLista = () => navigate(ROTAS.TIPO_FERIADO);

  const salvar = async (form: Formulario) => {
    if (desabilitado || salvandoAgora.current) return;
    await form.setTouched(Object.fromEntries(CAMPOS.map((campo) => [campo, true])), false);
    const erros = await form.validateForm();
    const primeiroErro = CAMPOS.find((campo) => erros[campo]);
    if (primeiroErro) {
      const idCampo = ID_DO_CAMPO[primeiroErro];
      if (idCampo) document.getElementById(idCampo)?.focus();
      return;
    }
    salvandoAgora.current = true;
    setSalvando(true);
    try {
      const dados = montarDados(form.values as ValoresTipoFeriado);
      if (idFeriado === null) await tipoFeriadoService.cadastrar(dados);
      else await tipoFeriadoService.alterar(idFeriado, dados);
      sucesso(
        novo ? "Novo tipo de feriado criado com sucesso." : "Tipo de feriado alterado com sucesso."
      );
      voltarParaLista();
    } catch (error_) {
      exibirErrosApi(error_, usuario.logado);
      const recusa = campoDaRecusa(error_);
      if (recusa) {
        await form.setFieldTouched(recusa.campo, true, false);
        form.setFieldError(recusa.campo, recusa.mensagem);
      }
    } finally {
      salvandoAgora.current = false;
      setSalvando(false);
    }
  };

  const voltar = async (form: Formulario) => {
    if (salvandoAgora.current) return;
    if (!form.dirty) {
      voltarParaLista();
      return;
    }
    const confirmou = await confirmar(
      "Atenção",
      "",
      "Suas alterações não foram salvas, deseja salvar agora?"
    );
    if (confirmou) await salvar(form);
    else voltarParaLista();
  };

  const excluir = async () => {
    if (idFeriado === null || salvandoAgora.current) return;
    const confirmou = await confirmar(
      "Excluir tipo de feriado",
      "",
      "Deseja realmente excluir este feriado?",
      "Excluir",
      "Cancelar",
      undefined,
      CONFIRMACAO_EXCLUSAO
    );
    if (!confirmou) return;
    salvandoAgora.current = true;
    setSalvando(true);
    try {
      await tipoFeriadoService.excluir([idFeriado]);
      sucesso("Tipo de feriado excluído com sucesso.");
      voltarParaLista();
    } catch (error_) {
      exibirErrosApi(error_, usuario.logado);
    } finally {
      salvandoAgora.current = false;
      setSalvando(false);
    }
  };

  const cancelar = async (form: Formulario) => {
    if (!form.dirty || salvandoAgora.current) return;
    const confirmou = await confirmar(
      "Atenção",
      "Você não salvou as informações preenchidas.",
      "Deseja realmente cancelar as alterações?"
    );
    if (confirmou) form.resetForm();
  };

  return (
    <Formik
      enableReinitialize
      initialValues={valoresIniciais as Record<string, unknown>}
      validationSchema={validacoes}
      onSubmit={() => undefined}
    >
      {(form: Formulario) => {
        const valores = form.values as ValoresTipoFeriado;
        const erroDe = (campo: string) =>
          form.touched[campo] ? form.errors[campo] : undefined;
        const alterar = (campo: keyof ValoresTipoFeriado, valor: unknown) => {
          form.setFieldValue(campo, valor);
          form.setFieldTouched(campo, true, false);
        };

        return (
          <div className="tipo-feriado-cadastro">
            <Cabecalho
              pagina={novo ? "Cadastro de tipo de feriado" : "Alteração de tipo de feriado"}
            >
              <BotaoVoltar onClick={() => voltar(form)} />
              {exibeFormulario && (
                <>
                  <Botao
                    id="SGP_BUTTON_CANCELAR"
                    label="Cancelar"
                    disabled={!form.dirty || salvando}
                    onClick={() => cancelar(form)}
                  />
                  <BotaoExcluirPadrao
                    disabled={!podeExcluir || bloqueado || salvando}
                    onClick={() => excluir()}
                  />
                  <Botao
                    id="SGP_BUTTON_ALTERAR_CADASTRAR"
                    label={novo ? "Cadastrar" : "Alterar"}
                    disabled={desabilitado || (!novo && !form.dirty)}
                    onClick={() => salvar(form)}
                  />
                </>
              )}
            </Cabecalho>
            <section
              className="calendario-card"
              aria-label="Dados do tipo de feriado"
              aria-busy={carregando}
            >
              {avisoPermissao && <output className="tipo-feriado-aviso">{avisoPermissao}</output>}
              {bloqueado && (
                <output className="tipo-feriado-aviso">
                  Este tipo de feriado possui eventos vinculados e não pode ser alterado.
                </output>
              )}
              {carga === "nao-encontrado" && (
                <p role="alert" className="tipo-feriado-aviso">
                  Tipo de feriado não encontrado.
                </p>
              )}
              {carga === "falha" && (
                <div role="alert" className="tipo-feriado-aviso tipo-feriado-falha">
                  <p>Não foi possível carregar o tipo de feriado.</p>
                  <Botao
                    id="SGP_BUTTON_TENTAR_NOVAMENTE"
                    label="Tentar novamente"
                    onClick={() => setTentativa((valor) => valor + 1)}
                  />
                </div>
              )}
              <Loader loading={carregando}>
                {exibeFormulario && (
                  <div className="tipo-feriado-campos">
                    <div className="tipo-feriado-campo-nome">
                      <CampoTexto
                        form={form}
                        name="nome"
                        id={ID_DO_CAMPO.nome}
                        tipo="input"
                        label="Nome do feriado"
                        placeholder="Nome do feriado"
                        maxlength={TAMANHO_NOME_FERIADO}
                        labelRequired
                        desabilitado={desabilitado}
                      />
                    </div>
                    <div className="tipo-feriado-campo-abrangencia">
                      <SelectCampo
                        id={ID_DO_CAMPO.abrangencia as string}
                        label="Abrangência"
                        labelRequired
                        placeholder="Selecione a abrangência"
                        lista={OPCOES_ABRANGENCIA}
                        valueOption="value"
                        valueText="label"
                        value={valores.abrangencia}
                        disabled={desabilitado}
                        erro={erroDe("abrangencia")}
                        onChange={(valor) => alterar("abrangencia", valor)}
                      />
                    </div>
                    <div className="tipo-feriado-campo-tipo">
                      <GrupoOpcoes<TipoFeriado>
                        id="tipo-feriado-tipo"
                        rotulo="Tipo"
                        opcoes={OPCOES_TIPO}
                        valor={valores.tipo}
                        desabilitado={desabilitado}
                        onChange={(valor) => alterar("tipo", valor)}
                      />
                    </div>
                    <div className="tipo-feriado-campo-data">
                      <CampoData
                        form={form}
                        name="dataFeriado"
                        label="Data do feriado"
                        labelRequired
                        formato={valores.tipo === TIPO_FERIADO_FIXO ? "DD/MM" : "DD/MM/YYYY"}
                        placeholder={valores.tipo === TIPO_FERIADO_FIXO ? "DD/MM" : "DD/MM/AAAA"}
                        desabilitado={desabilitado}
                      />
                    </div>
                    <div className="tipo-feriado-campo-situacao">
                      <GrupoOpcoes<boolean>
                        id="tipo-feriado-situacao"
                        rotulo="Situação"
                        opcoes={OPCOES_SITUACAO}
                        valor={valores.ativo}
                        desabilitado={desabilitado}
                        onChange={(valor) => alterar("ativo", valor)}
                      />
                    </div>
                  </div>
                )}
              </Loader>
              {detalhe && exibeFormulario && (
                <Auditoria
                  criadoEm={detalhe.criadoEm}
                  criadoPor={detalhe.criadoPor}
                  criadoRf={detalhe.criadoRf}
                  alteradoEm={detalhe.alteradoEm}
                  alteradoPor={detalhe.alteradoPor}
                  alteradoRf={detalhe.alteradoRf}
                />
              )}
            </section>
          </div>
        );
      }}
    </Formik>
  );
};

export default TipoFeriadoCadastro;
