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
    id: "e7412d9c-e17d-481a-9726-c1a531f42a3f",
    descricao: "2026 - CALENDARIO DE ATIVIDADES 2026 - ED. INFANTIL",
    anoLetivo: 2026,
    modalidade: 3,
  },
  {
    id: "9b2e7c1d-4a5f-4e8b-a1c3-6d7f8e9a0b1c",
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
