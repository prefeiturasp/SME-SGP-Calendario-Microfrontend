import {
  faCalendarAlt,
  faChevronDown,
  faChevronRight,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useEffect, useState } from "react";
import {
  FAIXAS_MESES,
  NOMES_MESES,
  mesmoDia,
  type FiltrosCalendarioEscolar,
} from "../../core/calendarioEscolar";
import MesCompleto from "./MesCompleto";

const GradeAnual = ({ filtros }: { filtros: FiltrosCalendarioEscolar }) => {
  const [mesAberto, setMesAberto] = useState<number | null>(null);
  const [diaSelecionado, setDiaSelecionado] = useState<Date | null>(null);
  const podeAbrir = !!filtros.tipoCalendarioSelecionado;

  useEffect(() => {
    setMesAberto(null);
    setDiaSelecionado(null);
  }, [
    filtros.tipoCalendarioSelecionado,
    filtros.dreSelecionada,
    filtros.unidadeEscolarSelecionada,
    filtros.eventoSme,
  ]);

  const abrirMes = (numeroMes: number) => {
    if (!podeAbrir) return;
    setMesAberto((atual) => (atual === numeroMes ? null : numeroMes));
    setDiaSelecionado(null);
  };

  const selecionarDia = (dia: Date) => {
    setDiaSelecionado((atual) => (mesmoDia(atual, dia) ? null : dia));
  };

  return (
    <div className="grade-anual">
      {FAIXAS_MESES.map((faixa) => (
        <div key={faixa.join("-")}>
          <div className="grade-anual-faixa">
            {faixa.map((numeroMes) => {
              const aberto = mesAberto === numeroMes;
              return (
                <div className="mes-cabecalho" key={numeroMes}>
                  <button
                    type="button"
                    className={`mes-cabecalho-botao${aberto ? " aberto" : ""}`}
                    disabled={!podeAbrir}
                    onClick={() => abrirMes(numeroMes)}
                    aria-expanded={aberto}
                    aria-label={NOMES_MESES[numeroMes - 1]}
                  >
                    <span className="mes-chevron">
                      <FontAwesomeIcon
                        icon={aberto ? faChevronDown : faChevronRight}
                        className=""
                      />
                    </span>
                    <span className="mes-cabecalho-nome">{NOMES_MESES[numeroMes - 1]}</span>
                    <span className="mes-cabecalho-icone">
                      <FontAwesomeIcon icon={faCalendarAlt} className="" />
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
          <MesCompleto
            meses={faixa}
            filtros={filtros}
            mesAberto={mesAberto}
            diaSelecionado={diaSelecionado}
            onSelecionarDia={selecionarDia}
          />
        </div>
      ))}
    </div>
  );
};

export default GradeAnual;
