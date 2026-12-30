import {
  Modalidade,
  ModalidadeTipoCalendario,
  OPCAO_TODOS,
} from "./constantes";
import { ordenarPorNome } from "./regras/reabertura";

export const EXIBIR_BOTAO_IMPRIMIR: boolean = false;

export const NOMES_MESES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
] as const;

export const DIAS_DA_SEMANA = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
] as const;

export const FAIXAS_MESES = [
  [1, 2, 3, 4],
  [5, 6, 7, 8],
  [9, 10, 11, 12],
] as const;

export type OpcaoFiltro = {
  valor: string;
  desc: string;
  abrev?: string;
};

export type TipoCalendarioAutocomplete = {
  id: number | string;
  descricao: string;
  anoLetivo?: number;
  modalidade?: number | string;
};

export type DiasLetivos = {
  dias?: number;
  estaAbaixoPermitido?: boolean;
};

export type TipoEventoDoDia = {
  dia: number;
  tiposEvento?: unknown[];
};

export type EventoDoDia = {
  tipoEvento?: string;
  nome?: string;
  dataInicio?: string;
  dataFim?: string;
  dreNome?: string;
  ueNome?: string;
  descricao?: string;
};

export type FiltrosCalendarioEscolar = {
  tipoCalendarioSelecionado?: string | number;
  eventoSme: boolean;
  dreSelecionada?: string;
  unidadeEscolarSelecionada?: string;
  anoLetivo?: number;
};

export const converterModalidade = (modalidadeCalendario?: number | string) => {
  const codigo =
    typeof modalidadeCalendario === "number"
      ? modalidadeCalendario
      : Number(modalidadeCalendario);
  switch (codigo) {
    case ModalidadeTipoCalendario.EJA:
      return Modalidade.EJA;
    case ModalidadeTipoCalendario.CELP:
      return Modalidade.CELP;
    case ModalidadeTipoCalendario.INFANTIL:
      return Modalidade.INFANTIL;
    case ModalidadeTipoCalendario.FUNDAMENTAL_MEDIO:
      return Modalidade.FUNDAMENTAL;
    default:
      return null;
  }
};

export const codigoDoFiltro = (codigo?: string) =>
  codigo && codigo !== OPCAO_TODOS ? codigo : undefined;

export const chaveDoDia = (dia: Date) =>
  `${dia.getFullYear()}-${String(dia.getMonth() + 1).padStart(2, "0")}-${String(dia.getDate()).padStart(2, "0")}`;

export const mesmoDia = (esquerda?: Date | null, direita?: Date | null) =>
  !!esquerda && !!direita && esquerda.getTime() === direita.getTime();

export const formatarNumeroDia = (dia: Date) =>
  String(dia.getDate()).padStart(2, "0");

export const montarGradeDoMes = (anoLetivo: number, mes: number): Date[][] => {
  const inicio = new Date(anoLetivo, mes - 1, 1);
  inicio.setDate(inicio.getDate() - inicio.getDay() - 1);

  return Array.from({ length: 6 }, () =>
    Array.from({ length: 7 }, () => {
      inicio.setDate(inicio.getDate() + 1);
      return new Date(inicio);
    }),
  );
};

export const mapearAbrangencias = (
  itens: Array<{ codigo?: string; nome?: string; abreviacao?: string }>,
): OpcaoFiltro[] =>
  itens
    .map((item) => ({
      valor: String(item.codigo ?? ""),
      desc: item.nome ?? "",
      abrev: item.abreviacao,
    }))
    .filter((item) => item.valor)
    .sort(ordenarPorNome("desc"));

export const comOpcaoTodas = (lista: OpcaoFiltro[]): OpcaoFiltro[] => [
  { valor: OPCAO_TODOS, desc: "Todas" },
  ...lista,
];

export const periodoDoEvento = (evento: EventoDoDia) => {
  if (!evento.dataInicio || !evento.dataFim) return null;
  const inicio = evento.dataInicio.slice(0, 10);
  const fim = evento.dataFim.slice(0, 10);
  if (inicio === fim) return null;
  return { inicio, fim };
};

export const formatarDataBr = (iso: string) => {
  const [ano, mes, dia] = iso.slice(0, 10).split("-");
  if (!ano || !mes || !dia) return iso;
  return `${dia}/${mes}/${ano}`;
};
