import { Checkbox } from "antd";
import { faPrint } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { Botao, BotaoVoltar } from "../../componentes/ui/Botao";
import { Cabecalho } from "../../componentes/ui/Cabecalho";
import { Loader } from "../../componentes/ui/Loader";
import { SelectAutocomplete } from "../../componentes/ui/SelectAutocomplete";
import { SelectCampo } from "../../componentes/ui/SelectCampo";
import {
  comOpcaoTodas,
  converterModalidade,
  EXIBIR_BOTAO_IMPRIMIR,
  mapearAbrangencias,
  type DiasLetivos,
  type FiltrosCalendarioEscolar,
  type OpcaoFiltro,
  type TipoCalendarioAutocomplete,
} from "../../core/calendarioEscolar";
import { exibirErrosApi, sucesso } from "../../core/config/alertas";
import { OPCAO_TODOS, URL_HOME } from "../../core/constantes";
import { useDestino } from "../../core/endereco";
import { calendarioEscolarService } from "../../services/calendarioEscolarService";
import type { RootState } from "../../types/redux";
import GradeAnual from "./GradeAnual";
import "./calendario-escolar.css";

const EVENTO_SME = true;

const CalendarioEscolar = () => {
  const navigate = useDestino();
  const usuario = useSelector((state: RootState) => state.usuario);

  const [consideraHistorico, setConsideraHistorico] = useState(false);
  const [dres, setDres] = useState<OpcaoFiltro[]>([]);
  const [ues, setUes] = useState<OpcaoFiltro[]>([]);
  const [tipos, setTipos] = useState<TipoCalendarioAutocomplete[]>([]);
  const [dreSelecionada, setDreSelecionada] = useState<string>();
  const [ueSelecionada, setUeSelecionada] = useState<string>();
  const [tipoSelecionado, setTipoSelecionado] = useState<string | number>();
  const [valorTipo, setValorTipo] = useState("");
  const [pesquisaTipo, setPesquisaTipo] = useState("");
  const [anoLetivo, setAnoLetivo] = useState<number>();
  const [diasLetivos, setDiasLetivos] = useState<DiasLetivos>({});
  const [carregandoDres, setCarregandoDres] = useState(false);
  const [carregandoUes, setCarregandoUes] = useState(false);
  const [carregandoTipos, setCarregandoTipos] = useState(false);
  const [imprimindo, setImprimindo] = useState(false);

  const filtros: FiltrosCalendarioEscolar = useMemo(
    () => ({
      tipoCalendarioSelecionado: tipoSelecionado,
      eventoSme: EVENTO_SME,
      dreSelecionada,
      unidadeEscolarSelecionada: ueSelecionada,
      anoLetivo,
    }),
    [anoLetivo, dreSelecionada, tipoSelecionado, ueSelecionada],
  );

  const limparCalendario = () => {
    setValorTipo("");
    setTipoSelecionado(undefined);
    setAnoLetivo(undefined);
  };

  const limparFiltros = () => {
    limparCalendario();
    setDreSelecionada(undefined);
    setUeSelecionada(undefined);
  };

  const obterDres = useCallback(async () => {
    setUeSelecionada(undefined);
    setUes([]);
    setCarregandoDres(true);
    try {
      const { data } = await calendarioEscolarService.buscarDres();
      const lista = mapearAbrangencias(Array.isArray(data) ? data : []);
      if (usuario.possuiPerfilSme) {
        setDres(comOpcaoTodas(lista));
        setDreSelecionada(OPCAO_TODOS);
      } else {
        setDres(lista);
      }
    } catch {
      setDres([]);
    } finally {
      setCarregandoDres(false);
    }
  }, [usuario.possuiPerfilSme]);

  useEffect(() => {
    void obterDres();
  }, [obterDres]);

  useEffect(() => {
    if (dres.length === 1) setDreSelecionada(dres[0].valor);
  }, [dres]);

  useEffect(() => {
    if (!dreSelecionada) {
      setUeSelecionada(undefined);
      setUes([]);
      return;
    }

    if (dreSelecionada === OPCAO_TODOS) {
      setUes([{ valor: OPCAO_TODOS, desc: "Todas" }]);
      setUeSelecionada(OPCAO_TODOS);
      return;
    }

    let ativo = true;
    const calendario = tipos.find((item) => item.id === tipoSelecionado);
    const modalidade = converterModalidade(calendario?.modalidade);
    setCarregandoUes(true);
    calendarioEscolarService
      .buscarUes(dreSelecionada, modalidade, new Date().getFullYear())
      .then(({ data }) => {
        if (!ativo) return;
        const lista = mapearAbrangencias(Array.isArray(data) ? data : []);
        if (lista.length && usuario.possuiPerfilSmeOuDre) {
          setUes(comOpcaoTodas(lista));
          setUeSelecionada(OPCAO_TODOS);
        } else {
          setUes(lista);
        }
      })
      .catch(() => {
        if (ativo) setUes([]);
      })
      .finally(() => {
        if (ativo) setCarregandoUes(false);
      });

    return () => {
      ativo = false;
    };
  }, [dreSelecionada, usuario.possuiPerfilSmeOuDre]);

  useEffect(() => {
    if (ues.length === 1) setUeSelecionada(ues[0].valor);
  }, [ues]);

  useEffect(() => {
    if (!ueSelecionada) {
      limparCalendario();
      return;
    }

    let ativo = true;
    setCarregandoTipos(true);
    calendarioEscolarService
      .obterTiposCalendario(pesquisaTipo)
      .then(({ data }) => {
        if (!ativo) return;
        const lista = Array.isArray(data) ? data : [];
        setTipos(lista);
        if (lista.length === 1) {
          setValorTipo(lista[0].descricao);
          setTipoSelecionado(lista[0].id);
          setAnoLetivo(lista[0].anoLetivo);
        }
      })
      .catch(() => {
        if (ativo) setTipos([]);
      })
      .finally(() => {
        if (ativo) setCarregandoTipos(false);
      });

    return () => {
      ativo = false;
    };
  }, [pesquisaTipo, ueSelecionada]);

  useEffect(() => {
    if (!tipoSelecionado || !ueSelecionada) {
      setDiasLetivos({});
      return;
    }

    calendarioEscolarService
      .consultarDiasLetivos({
        tipoCalendarioId: tipoSelecionado,
        dreId: dreSelecionada,
        ueId: ueSelecionada,
      })
      .then(({ data }) => setDiasLetivos(data ?? {}))
      .catch((falha) => {
        setDiasLetivos({});
        exibirErrosApi(falha);
      });
  }, [dreSelecionada, tipoSelecionado, ueSelecionada]);

  const aoSelecionarDre = (dre: string | string[]) => {
    limparCalendario();
    setDreSelecionada(String(dre));
    setUeSelecionada(undefined);
  };

  const aoSelecionarUe = (ue: string | string[]) => {
    limparCalendario();
    setUeSelecionada(String(ue));
  };

  const selecionarTipo = (descricao: string) => {
    const tipo = tipos.find((item) => item.descricao === descricao);
    setValorTipo(descricao);
    setTipoSelecionado(tipo?.id);
    setAnoLetivo(tipo?.anoLetivo);
  };

  const buscarTipo = (nome: string) => {
    if (nome.length > 2 || nome.length === 0) {
      setPesquisaTipo(nome);
    }
  };

  const imprimir = async () => {
    setImprimindo(true);
    try {
      await calendarioEscolarService.imprimir({
        DreCodigo: dreSelecionada,
        UeCodigo: ueSelecionada,
        TipoCalendarioId: tipoSelecionado,
        EhSME: EVENTO_SME,
      });
      sucesso(
        "Solicitação de geração do relatório gerada com sucesso. Em breve você receberá uma notificação com o resultado.",
      );
    } catch (falha) {
      exibirErrosApi(falha);
    } finally {
      setImprimindo(false);
    }
  };

  const abaixoDoMinimo = !!diasLetivos.estaAbaixoPermitido;
  const mostrarDias =
    diasLetivos.dias !== undefined || !!diasLetivos.estaAbaixoPermitido;

  return (
    <>
      <Cabecalho pagina="Calendário escolar">
        <BotaoVoltar onClick={() => navigate(URL_HOME)} />
      </Cabecalho>
      <section className="calendario-card">
        <div className="calendario-escolar-filtros">
          <div className="calendario-escolar-historico">
            <Checkbox
              id="SGP_CHECKBOX_EXIBIR_HISTORICO"
              checked={consideraHistorico}
              onChange={(evento) => {
                limparFiltros();
                setConsideraHistorico(evento.target.checked);
              }}
            >
              Exibir histórico?
            </Checkbox>
          </div>
          <Loader loading={carregandoDres}>
            <SelectCampo
              id="dre"
              label="Diretoria Regional de Educação (DRE)"
              placeholder="Diretoria Regional de Educação (DRE)"
              lista={dres}
              valueOption="valor"
              valueText="desc"
              value={dreSelecionada}
              disabled={!dres.length || dres.length === 1}
              showSearch
              onChange={aoSelecionarDre}
            />
          </Loader>
          <Loader loading={carregandoUes}>
            <SelectCampo
              id="ue"
              label="Unidade Escolar (UE)"
              placeholder="Unidade Escolar (UE)"
              lista={ues}
              valueOption="valor"
              valueText="desc"
              value={ueSelecionada}
              disabled={!dreSelecionada || ues.length === 1}
              showSearch
              onChange={aoSelecionarUe}
            />
          </Loader>
          <Loader loading={carregandoTipos}>
            <SelectAutocomplete
              id="tipoCalendarioId"
              label="Calendário"
              placeholder="Tipo de calendário"
              lista={tipos}
              value={valorTipo}
              disabled={tipos.length === 1 || !ueSelecionada}
              onSelect={selecionarTipo}
              onChange={selecionarTipo}
              handleSearch={buscarTipo}
            />
          </Loader>
        </div>

        <div className="calendario-escolar-acoes">
          {EXIBIR_BOTAO_IMPRIMIR && (
            <Loader loading={imprimindo}>
              <Botao
                id="btn-imprimir-relatorio-calendario"
                cor="azul"
                titulo="Imprimir"
                disabled={!tipoSelecionado}
                onClick={() => void imprimir()}
                icone={<FontAwesomeIcon icon={faPrint} className="" />}
              />
            </Loader>
          )}
          <div className="calendario-escolar-dias-letivos">
            {abaixoDoMinimo && (
              <div className="calendario-escolar-label-dias abaixo">
                Abaixo do mínimo estabelecido pela legislação
              </div>
            )}
            {mostrarDias && (
              <div
                className={`calendario-escolar-label-dias ${abaixoDoMinimo ? "abaixo" : "ok"}`}
              >
                Nº de dias letivos: {diasLetivos.dias?.toString()}
              </div>
            )}
          </div>
        </div>

        <Loader loading={carregandoTipos}>
          <GradeAnual filtros={filtros} />
        </Loader>
      </section>
    </>
  );
};

export default CalendarioEscolar;
