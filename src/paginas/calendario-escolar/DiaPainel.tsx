import { Tooltip } from "antd";
import { faInfoCircle } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useEffect, useState } from "react";
import { Loader } from "../../componentes/ui/Loader";
import {
  formatarDataBr,
  mesmoDia,
  periodoDoEvento,
  type EventoDoDia,
  type FiltrosCalendarioEscolar,
} from "../../core/calendarioEscolar";
import { calendarioEscolarService } from "../../services/calendarioEscolarService";

const DiaPainel = ({
  dias,
  mesAtual,
  filtros,
  diaSelecionado,
}: {
  dias: Date[];
  mesAtual: number;
  filtros: FiltrosCalendarioEscolar;
  diaSelecionado: Date | null;
}) => {
  const aberto = dias.some((dia) => mesmoDia(dia, diaSelecionado));
  const [eventos, setEventos] = useState<EventoDoDia[]>([]);
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    if (!aberto || !diaSelecionado || !filtros.tipoCalendarioSelecionado) {
      setEventos([]);
      return;
    }

    let ativo = true;
    setCarregando(true);
    calendarioEscolarService
      .obterEventosDoDia(mesAtual, diaSelecionado.getDate(), filtros)
      .then((resposta) => {
        if (ativo) setEventos(Array.isArray(resposta.data) ? resposta.data : []);
      })
      .catch(() => {
        if (ativo) setEventos([]);
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, [aberto, diaSelecionado, filtros, mesAtual]);

  return (
    <div className={`dia-completo${aberto ? " visivel" : ""}`}>
      {aberto && (
        <Loader loading={carregando}>
          {carregando && <p className="text-center">Carregando eventos...</p>}
          {!carregando && eventos.length === 0 && (
            <div className="dia-completo-vazio">Sem eventos neste dia</div>
          )}
          {!carregando &&
            eventos.map((evento) => {
              const periodo = periodoDoEvento(evento);
              return (
                <div
                  className="dia-completo-linha"
                  key={`${evento.nome ?? ""}-${evento.dataInicio ?? ""}-${evento.tipoEvento ?? ""}`}
                >
                  <div className="dia-completo-evento">
                    <span className="pilula-evento">{evento.tipoEvento || ""}</span>
                    <div className="dia-completo-detalhes">
                      <div>{evento.nome}</div>
                      {periodo && (
                        <div>
                          Data Início: <strong>{formatarDataBr(periodo.inicio)}</strong>
                          {" - "}
                          Data Fim: <strong>{formatarDataBr(periodo.fim)}</strong>
                        </div>
                      )}
                      {evento.dreNome && (
                        <div>
                          DRE: <strong>{evento.dreNome}</strong>
                        </div>
                      )}
                      {evento.ueNome && (
                        <div>
                          UE: <strong>{evento.ueNome}</strong>
                        </div>
                      )}
                    </div>
                  </div>
                  {evento.descricao && (
                    <Tooltip title={evento.descricao}>
                      <span className="dia-completo-info">
                        <FontAwesomeIcon icon={faInfoCircle} className="" />
                        Detalhes
                      </span>
                    </Tooltip>
                  )}
                </div>
              );
            })}
        </Loader>
      )}
    </div>
  );
};

export default DiaPainel;
