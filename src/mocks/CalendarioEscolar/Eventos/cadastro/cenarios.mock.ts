export const CENARIOS_EVENTO = {
  emAprovacao: [302, 307],
  semPermissaoPorPerfil: [316],
  comComunicadoVigente: [315],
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
