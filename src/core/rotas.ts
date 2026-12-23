import { ROTAS } from "./constantes";
import { ehCodigoTipoFeriado } from "./tipoFeriado";
import { semBarraFinal } from "./utils";

export type TelaCalendario =
  | "calendario-escolar"
  | "eventos"
  | "evento-cadastro"
  | "tipo-feriado"
  | "tipo-feriado-cadastro"
  | "periodos-escolares"
  | "periodo-fechamento-abertura"
  | "periodo-fechamento-reabertura"
  | "periodo-fechamento-reabertura-cadastro"
  | "tipo-calendario-escolar"
  | "tipo-calendario-escolar-cadastro"
  | "tipo-eventos"
  | "tipo-eventos-formulario";

const PREFIXO_EDICAO_TIPO_FERIADO = `${ROTAS.TIPO_FERIADO}/editar/`;

export const ehRotaNovoTipoFeriado = (caminho: string) =>
  semBarraFinal(caminho) === `${ROTAS.TIPO_FERIADO}/novo`;

export const ehRotaNovoEvento = (caminho: string) =>
  semBarraFinal(caminho).startsWith(`${ROTAS.EVENTOS}/novo`);

export const ehRotaNovaReabertura = (caminho: string) =>
  caminho.startsWith(`${ROTAS.PERIODO_FECHAMENTO_REABERTURA}/novo`);

export const ehRotaCadastroTipoFeriado = (caminho: string) =>
  caminho === `${ROTAS.TIPO_FERIADO}/novo` ||
  (caminho.startsWith(PREFIXO_EDICAO_TIPO_FERIADO) &&
    ehCodigoTipoFeriado(caminho.slice(PREFIXO_EDICAO_TIPO_FERIADO.length)));

export const resolverTela = (pathname: string): TelaCalendario | null => {
  const caminho = semBarraFinal(pathname) || "/";

  if (caminho === ROTAS.TIPO_FERIADO) return "tipo-feriado";

  if (ehRotaCadastroTipoFeriado(caminho)) return "tipo-feriado-cadastro";

  if (
    caminho === ROTAS.PERIODOS_ESCOLARES ||
    caminho.startsWith(`${ROTAS.PERIODOS_ESCOLARES}/`)
  ) {
    return "periodos-escolares";
  }

  if (
    caminho === ROTAS.PERIODO_FECHAMENTO_ABERTURA ||
    caminho.startsWith(`${ROTAS.PERIODO_FECHAMENTO_ABERTURA}/`)
  ) {
    return "periodo-fechamento-abertura";
  }

  if (ehRotaNovaReabertura(caminho)) return "periodo-fechamento-reabertura-cadastro";

  if (caminho.startsWith(`${ROTAS.PERIODO_FECHAMENTO_REABERTURA}/editar`)) {
    return "periodo-fechamento-reabertura-cadastro";
  }

  if (
    caminho === ROTAS.PERIODO_FECHAMENTO_REABERTURA ||
    caminho.startsWith(`${ROTAS.PERIODO_FECHAMENTO_REABERTURA}/`)
  ) {
    return "periodo-fechamento-reabertura";
  }

  if (caminho === ROTAS.EVENTOS) return "eventos";

  if (caminho.startsWith(`${ROTAS.EVENTOS}/`)) {
    const [segmento] = caminho.slice(ROTAS.EVENTOS.length + 1).split("/");
    if (segmento === "novo" || segmento === "editar") return "evento-cadastro";
    return "eventos";
  }
  
  if (
    caminho === `${ROTAS.TIPO_EVENTOS}/novo` ||
    caminho.startsWith(`${ROTAS.TIPO_EVENTOS}/editar/`)
  ) {
    return "tipo-eventos-formulario";
  }

  if (
    caminho === ROTAS.TIPO_EVENTOS ||
    caminho.startsWith(`${ROTAS.TIPO_EVENTOS}/`)
  ) {
    return "tipo-eventos";
  }

  if (
    caminho === `${ROTAS.TIPO_CALENDARIO_ESCOLAR}/novo` ||
    caminho.startsWith(`${ROTAS.TIPO_CALENDARIO_ESCOLAR}/editar/`)
  ) {
    return "tipo-calendario-escolar-cadastro";
  }

  if (caminho === ROTAS.TIPO_CALENDARIO_ESCOLAR) {
    return "tipo-calendario-escolar";
  }

  if (caminho === ROTAS.CALENDARIO_ESCOLAR) {
    return "calendario-escolar";
  }

  return null;
};
