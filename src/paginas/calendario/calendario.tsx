import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation } from "react-router-dom";
import { definirUrlApiCalendario, definirUrlApiSgp } from "../../config";
import { AntdAppProvider } from "../../core/config/antd-app-provider";
import { caminhoEfetivo } from "../../core/endereco";
import { resolverTela } from "../../core/rotas";
import { registrarDispatch } from "../../core/sessao";
import { definirSessaoApi } from "../../core/servico/apiSgp";
import EventosCadastro from "../eventos/cadastro/EventosCadastro";
import EventosLista from "../eventos/lista/EventosLista";
import PeriodoFechamentoAbertura from "../periodo-fechamento-abertura/PeriodoFechamentoAbertura";
import ReaberturaCadastro from "../periodo-fechamento-reabertura/ReaberturaCadastro";
import ReaberturaLista from "../periodo-fechamento-reabertura/ReaberturaLista";
import PeriodosEscolares from "../periodos-escolares/PeriodosEscolares";
import TipoCalendarioCadastro from "../tipo-calendario/TipoCalendarioCadastro";
import TipoCalendarioListagem from "../tipo-calendario/TipoCalendarioListagem";
import { TipoEventosListagem } from "../tipo-evento/TipoEventosListagem";
import { TipoEventosFormulario } from "../tipo-evento-formulario/TipoEventoFormulario";
import TipoFeriadoCadastro from "../tipo-feriado/TipoFeriadoCadastro";
import TipoFeriadoLista from "../tipo-feriado/TipoFeriadoLista";
import type { RootState } from "../../types/redux";
import "../../estilos.css";

export type CalendarioProps = {
  apiUrl?: string;
  calendarioApiUrl?: string;
};

const Calendario = ({ apiUrl, calendarioApiUrl }: CalendarioProps) => {
  const dispatch = useDispatch();
  const usuario = useSelector((state: RootState) => state.usuario);
  const location = useLocation();
  const [versaoEndereco, setVersaoEndereco] = useState(0);

  useEffect(() => {
    const atualizar = () => setVersaoEndereco((valor) => valor + 1);
    globalThis.addEventListener("popstate", atualizar);
    return () => globalThis.removeEventListener("popstate", atualizar);
  }, []);

  if (apiUrl) definirUrlApiSgp(apiUrl);
  if (calendarioApiUrl) definirUrlApiCalendario(calendarioApiUrl);
  definirSessaoApi({
    token: usuario?.token,
    logado: usuario?.logado,
    dataHoraExpiracao: usuario?.dataHoraExpiracao,
  });
  registrarDispatch(dispatch);

  const tela = resolverTela(caminhoEfetivo(location.pathname));

  return (
    <AntdAppProvider>
      <div className="calendario-pagina">
        {tela === "eventos" && <EventosLista key={`eventos-${versaoEndereco}`} />}
        {tela === "evento-cadastro" && (
          <EventosCadastro key={`evento-cadastro-${versaoEndereco}`} />
        )}
        {tela === "tipo-feriado" && <TipoFeriadoLista key={`feriados-${versaoEndereco}`} />}
        {tela === "tipo-feriado-cadastro" && (
          <TipoFeriadoCadastro key={`feriado-cadastro-${versaoEndereco}`} />
        )}
        {tela === "periodos-escolares" && (
          <PeriodosEscolares key={`periodos-${versaoEndereco}`} />
        )}
        {tela === "periodo-fechamento-abertura" && (
          <PeriodoFechamentoAbertura key={`abertura-${versaoEndereco}`} />
        )}
        {tela === "periodo-fechamento-reabertura" && (
          <ReaberturaLista key={`reabertura-${versaoEndereco}`} />
        )}
        {tela === "periodo-fechamento-reabertura-cadastro" && (
          <ReaberturaCadastro key={`cadastro-${versaoEndereco}`} />
        )}
        {tela === "tipo-calendario-escolar" && (
          <TipoCalendarioListagem key={`tipo-calendario-${versaoEndereco}`} />
        )}
        {tela === "tipo-eventos" && (
          <TipoEventosListagem key={`tipo-calendario-${versaoEndereco}`} />
        )}
        {tela === "tipo-eventos-formulario" && (
          <TipoEventosFormulario key={`tipo-evento-form-${versaoEndereco}`} />
        )}
        {tela === "tipo-calendario-escolar-cadastro" && (
          <TipoCalendarioCadastro key={`tipo-calendario-form-${versaoEndereco}`} />
        )}
        {!tela && <p>Tela de calendário não encontrada para esta rota.</p>}
      </div>
    </AntdAppProvider>
  );
};

export default Calendario;
