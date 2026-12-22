import { useEffect, useState } from "react";
import { Loader } from "../../componentes/ui/Loader";
import {
  DIAS_DA_SEMANA,
  chaveDoDia,
  formatarNumeroDia,
  mesmoDia,
  montarGradeDoMes,
  type FiltrosCalendarioEscolar,
  type TipoEventoDoDia,
} from "../../core/calendarioEscolar";
import { exibirErrosApi } from "../../core/config/alertas";
import { calendarioEscolarService } from "../../services/calendarioEscolarService";
import DiaPainel from "./DiaPainel";

const MesCompleto = ({
  meses,
  filtros,
  mesAberto,
  diaSelecionado,
  onSelecionarDia,
}: {
  meses: readonly number[];
  filtros: FiltrosCalendarioEscolar;
  mesAberto: number | null;
  diaSelecionado: Date | null;
  onSelecionarDia: (dia: Date) => void;
}) => {
  const mesDaFaixa = mesAberto && meses.includes(mesAberto) ? mesAberto : null;
  const [grade, setGrade] = useState<Date[][]>([]);
  const [tipos, setTipos] = useState<TipoEventoDoDia[]>([]);
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    if (!mesDaFaixa || !filtros.anoLetivo || !filtros.tipoCalendarioSelecionado) {
      setGrade([]);
      setTipos([]);
      return;
    }

    setGrade(montarGradeDoMes(filtros.anoLetivo, mesDaFaixa));
    let ativo = true;
    setCarregando(true);
    calendarioEscolarService
      .obterTiposEventoDoMes(mesDaFaixa, filtros)
      .then((resposta) => {
        if (ativo) setTipos(Array.isArray(resposta.data) ? resposta.data : []);
      })
      .catch((falha) => {
        if (ativo) {
          setTipos([]);
          exibirErrosApi(falha);
        }
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, [filtros, mesDaFaixa]);

  if (!mesDaFaixa) return null;

  return (
    <div className="mes-completo">
      <Loader loading={carregando}>
        <div className="mes-completo-semana-cabecalho">
          {DIAS_DA_SEMANA.map((nome) => (
            <div className="mes-completo-dia-semana" key={nome}>
              {nome}
            </div>
          ))}
        </div>
        {grade.map((semana) => (
          <div key={semana.map(chaveDoDia).join("-")}>
            <div className="mes-completo-semana">
              {semana.map((dia) => {
                const doMes = dia.getMonth() + 1 === mesDaFaixa;
                const tiposDoDia = tipos.find((item) => item.dia === dia.getDate());
                const temEvento = doMes && !!tiposDoDia?.tiposEvento?.length;
                const selecionado = mesmoDia(dia, diaSelecionado);
                const classe = [
                  "mes-dia",
                  dia.getDay() === 0 ? "domingo" : "",
                  dia.getDay() === 6 ? "sabado" : "",
                  selecionado ? "selecionado" : "",
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <button
                    type="button"
                    className={classe}
                    key={chaveDoDia(dia)}
                    onClick={() => onSelecionarDia(dia)}
                    aria-label={chaveDoDia(dia)}
                  >
                    <span className={`mes-dia-numero${doMes ? "" : " fora"}`}>
                      {formatarNumeroDia(dia)}
                    </span>
                    {temEvento && (
                      <span className="mes-dia-evento">
                        <span className="pilula-evento">Evento</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <DiaPainel
              dias={semana}
              mesAtual={mesDaFaixa}
              filtros={filtros}
              diaSelecionado={diaSelecionado}
            />
          </div>
        ))}
      </Loader>
    </div>
  );
};

export default MesCompleto;
