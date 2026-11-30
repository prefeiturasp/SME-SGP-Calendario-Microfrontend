import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ROTAS } from "./constantes";
import { ehRotaCadastroTipoFeriado } from "./rotas";
import { semBarraFinal } from "./utils";

export const lerParametros = (pathname: string) => {
  const editar = /\/editar\/([^/]+)(?:\/([^/]+))?/.exec(pathname);
  const novo = /\/novo\/([^/]+)/.exec(pathname);
  return {
    id: editar?.[1],
    tipoCalendarioId: novo?.[1] ?? editar?.[2],
  };
};

export const caminhoEfetivo = (pathnameDoRouter: string) => {
  if (
    typeof globalThis.window !== "undefined" &&
    resolverPeloEndereco(globalThis.location.pathname)
  ) {
    return globalThis.location.pathname;
  }
  return pathnameDoRouter;
};

const resolverPeloEndereco = (pathname: string) => {
  return (
    pathname.includes("/calendario-escolar/eventos") ||
    semBarraFinal(pathname) === ROTAS.TIPO_FERIADO ||
    ehRotaCadastroTipoFeriado(semBarraFinal(pathname)) ||
    pathname.includes("/calendario-escolar/periodos-escolares") ||
    pathname.includes("/calendario-escolar/periodo-fechamento-abertura") ||
    pathname.includes("/calendario-escolar/periodo-fechamento-reabertura") ||
    pathname.includes("/calendario-escolar/tipo-calendario-escolar") ||
    pathname.includes("/calendario-escolar/tipo-eventos")
  );
};

export const sincronizarEndereco = (destino: string) => {
  if (typeof globalThis.window === "undefined") return;
  if (globalThis.location.pathname === destino) return;
  globalThis.history.pushState(null, "", destino);
  globalThis.dispatchEvent(new PopStateEvent("popstate"));
};

export const useDestino = () => {
  const navigate = useNavigate();
  return (destino: string) => {
    navigate(destino);
    sincronizarEndereco(destino);
  };
};

export const useRotaCalendario = () => {
  const location = useLocation();
  const params = useParams();
  const caminho = caminhoEfetivo(location.pathname);
  const daUrl = lerParametros(caminho);
  return {
    caminho,
    id: params.id || daUrl.id,
    tipoCalendarioId: params.tipoCalendarioId || daUrl.tipoCalendarioId,
  };
};
