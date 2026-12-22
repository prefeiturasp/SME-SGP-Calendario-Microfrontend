import type {
  DiasLetivos,
  EventoDoDia,
  TipoCalendarioAutocomplete,
  TipoEventoDoDia,
} from "../core/calendarioEscolar";

export const dresMock = [
  { codigo: "108100", nome: "DRE BUTANTA", abreviacao: "BT" },
  { codigo: "108200", nome: "DRE CAMPO LIMPO", abreviacao: "CL" },
];

export const uesMock = [
  { codigo: "019530", nome: "EMEF JULIO MESQUITA" },
  { codigo: "019531", nome: "EMEF OUTRA ESCOLA" },
];

export const tiposCalendarioMock: TipoCalendarioAutocomplete[] = [
  {
    id: 1,
    descricao: "2026 - CALENDARIO DE ATIVIDADES 2026 - ED. INFANTIL",
    anoLetivo: 2026,
    modalidade: 3,
  },
  {
    id: 2,
    descricao: "2026 - FUNDAMENTAL",
    anoLetivo: 2026,
    modalidade: 1,
  },
];

export const diasLetivosMock: DiasLetivos = {
  dias: 211,
  estaAbaixoPermitido: false,
};

export const tiposEventoJaneiroMock: TipoEventoDoDia[] = [
  { dia: 2, tiposEvento: [1] },
  { dia: 5, tiposEvento: [1] },
];

export const eventosDoDiaMock: EventoDoDia[] = [
  {
    tipoEvento: "Feriado",
    nome: "Recesso escolar",
    dataInicio: "2026-01-02",
    dataFim: "2026-01-05",
    dreNome: "DRE BUTANTA",
    ueNome: "EMEF JULIO MESQUITA",
    descricao: "Recesso previsto no calendário.",
  },
];
