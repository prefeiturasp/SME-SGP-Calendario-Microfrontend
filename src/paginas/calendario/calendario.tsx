import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation } from "react-router-dom";
import { AcessoNegado } from "../../componentes/ui/AcessoNegado";
import { definirUrlApiCalendario, definirUrlApiSgp } from "../../config";
import { useAcesso } from "../../core/acesso/useAcesso";
import { AntdAppProvider } from "../../core/config/antd-app-provider";
import { ROTAS } from "../../core/constantes";
import { caminhoEfetivo } from "../../core/endereco";
import {
  ehRotaNovaReabertura,
  ehRotaNovoEvento,
  ehRotaNovoTipoFeriado,
  resolverTela,
} from "../../core/rotas";
import { registrarDispatch } from "../../core/sessao";
import { definirSessaoApi } from "../../core/servico/apiSgp";
import CalendarioEscolar from "../calendario-escolar/CalendarioEscolar";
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
  const acessoFeriado = useAcesso(ROTAS.TIPO_FERIADO);
  const acessoEventos = useAcesso(ROTAS.EVENTOS);
  const acessoReabertura = useAcesso(ROTAS.PERIODO_FECHAMENTO_REABERTURA);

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

  const caminho = caminhoEfetivo(location.pathname);
  const tela = resolverTela(caminho);
  const liberadaPara = (acesso: typeof acessoFeriado, novo: boolean) =>
    novo ? acesso.podeIncluir : acesso.podeConsultar;
  let telaLiberada = true;
  if (tela === "tipo-feriado" || tela === "tipo-feriado-cadastro") {
    telaLiberada = liberadaPara(acessoFeriado, ehRotaNovoTipoFeriado(caminho));
  }
  if (tela === "eventos" || tela === "evento-cadastro") {
    telaLiberada = liberadaPara(acessoEventos, ehRotaNovoEvento(caminho));
  }
  if (tela === "periodo-fechamento-reabertura" || tela === "periodo-fechamento-reabertura-cadastro") {
    telaLiberada = liberadaPara(acessoReabertura, ehRotaNovaReabertura(caminho));
  }

  return (
    <AntdAppProvider>
      <div className="calendario-pagina">
        {telaLiberada && tela === "eventos" && <EventosLista key={`eventos-${versaoEndereco}`} />}
        {telaLiberada && tela === "evento-cadastro" && (
          <EventosCadastro key={`evento-cadastro-${versaoEndereco}`} />
        )}
        {!telaLiberada && <AcessoNegado />}
        {telaLiberada && tela === "tipo-feriado" && (
          <TipoFeriadoLista key={`feriados-${versaoEndereco}`} />
        )}
        {telaLiberada && tela === "tipo-feriado-cadastro" && (
          <TipoFeriadoCadastro key={`feriado-cadastro-${versaoEndereco}`} />
        )}
        {tela === "periodos-escolares" && (
          <PeriodosEscolares key={`periodos-${versaoEndereco}`} />
        )}
        {tela === "periodo-fechamento-abertura" && (
          <PeriodoFechamentoAbertura key={`abertura-${versaoEndereco}`} />
        )}
        {telaLiberada && tela === "periodo-fechamento-reabertura" && (
          <ReaberturaLista key={`reabertura-${versaoEndereco}`} />
        )}
        {telaLiberada && tela === "periodo-fechamento-reabertura-cadastro" && (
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
        {tela === "calendario-escolar" && (
          <CalendarioEscolar key={`calendario-escolar-${versaoEndereco}`} />
        )}
        {!tela && <p>Tela de calendário não encontrada para esta rota.</p>}
      </div>
    </AntdAppProvider>
  );
};

export default Calendario;
