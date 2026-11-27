/**
 * Eventos do mock que reproduzem os alertas e bloqueios do SGP.
 * Os demais cenários saem dos próprios dados enviados no cadastro.
 */
export const CENARIOS_EVENTO = {
  /** Evento aguardando aprovação: a alteração é recusada. */
  emAprovacao: [302, 307],
  /** O perfil não pode alterar nem excluir este evento. */
  semPermissaoPorPerfil: [316],
  /** Existe comunicado vigente vinculado: a exclusão é recusada. */
  comComunicadoVigente: [315],
  /** Eventos de uma mesma série de repetição. */
  serieDeRepeticao: [301, 305],
} as const;

/** Indica se o evento faz parte da lista de um cenário. */
export const ehDoCenario = (lista: readonly number[], id: number) => lista.includes(id);

export const recorrenciaDaSerie = {
  dataInicio: "2025-02-07T00:00:00",
  dataFim: "2025-03-28T00:00:00",
  padrao: "1",
  padraoRecorrenciaMensal: "0",
  diaDeOcorrencia: "",
  diasDaSemana: ["5"],
  repeteACada: 7,
};
