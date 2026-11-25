import type { TipoCalendario } from "../core/constantes";
import { paraDia } from "../core/datas";
import type {
  CadastroReabertura,
  FonteFechamentoReabertura,
  ReaberturaDetalhe,
  RespostaFonte,
} from "../core/fechamentoReabertura";
import {
  encontrarReaberturaSobreposta,
  mensagemReaberturaSobreposta,
  type Abrangencia,
} from "../core/regras/reabertura";

// Cenários independentes das demais telas. Nenhuma operação persiste dados.
const calendarios: TipoCalendario[] = [
  {
    id: 1,
    descricao: "2026 - INF - CALENDÁRIO DE ATIVIDADES 2026 - ED. INFANTIL",
    anoLetivo: 2026,
    periodo: 1,
    modalidade: 3,
  },
  {
    id: 2,
    descricao: "2026 - EF - CALENDÁRIO 2026 - ENSINO FUNDAMENTAL",
    anoLetivo: 2026,
    periodo: 1,
    modalidade: 1,
  },
  {
    id: 3,
    descricao: "2026 - EJA - CALENDÁRIO 2026 - 1º SEMESTRE",
    anoLetivo: 2026,
    periodo: 2,
    modalidade: 2,
  },
];

const dres: Abrangencia[] = [
  { codigo: "100001", nome: "DRE FICTICIA NORTE" },
  { codigo: "100002", nome: "DRE FICTICIA SUL" },
  { codigo: "100003", nome: "DRE FICTICIA LESTE" },
];

// A DRE 100003 tem uma única UE: a tela a seleciona e bloqueia o campo.
const uesPorDre: Record<string, Abrangencia[]> = {
  "100001": [
    { codigo: "900001", nome: "EMEF FICTICIA DE TESTE NORTE I" },
    { codigo: "900002", nome: "EMEF FICTICIA DE TESTE NORTE II" },
  ],
  "100002": [
    { codigo: "900011", nome: "EMEF FICTICIA DE TESTE SUL I" },
    { codigo: "900012", nome: "CEU EMEF FICTICIA DE TESTE SUL" },
  ],
  "100003": [{ codigo: "900021", nome: "EMEF FICTICIA DE TESTE LESTE" }],
};

const autoria = {
  criadoEm: "2026-05-21T13:35:00Z",
  criadoPor: "Usuário de demonstração",
  criadoRf: "0000000",
};

const reaberturas: ReaberturaDetalhe[] = [
  {
    id: 1,
    tipoCalendarioId: 1,
    descricao: "Prorrogação de prazo do 1° semestre",
    dataInicio: "2026-07-04",
    dataFim: "2026-09-14",
    bimestres: [true, true, false, false],
    ...autoria,
    alteradoEm: "2026-08-31T10:28:00Z",
    alteradoPor: "Usuário de demonstração",
    alteradoRf: "0000000",
  },
  {
    id: 2,
    tipoCalendarioId: 1,
    dreCodigo: "100001",
    descricao: "Reabertura da DRE Norte",
    dataInicio: "2026-10-01",
    dataFim: "2026-10-15",
    bimestres: [false, false, true, false],
    ...autoria,
  },
  {
    id: 3,
    tipoCalendarioId: 1,
    dreCodigo: "100001",
    ueCodigo: "900001",
    descricao: "Reabertura da EMEF Norte I",
    dataInicio: "2026-11-03",
    dataFim: "2026-11-13",
    bimestres: [false, false, true, false],
    ...autoria,
  },
  {
    id: 4,
    tipoCalendarioId: 3,
    descricao: "Reabertura da EJA - 1º semestre",
    dataInicio: "2026-07-06",
    dataFim: "2026-07-17",
    bimestres: [true, true],
    ...autoria,
  },
];

const responder = <T>(data: T): RespostaFonte<T> => ({
  data: structuredClone(data),
  status: 200,
});

const rejeitar = (mensagem: string): never => {
  // Mesmo formato lido por exibirErrosApi e pelo futuro adaptador de BFF.
  const falha = new Error(mensagem);
  throw Object.assign(falha, { response: { data: { mensagens: [mensagem] } } });
};

const obterReabertura = (id: string | number) =>
  reaberturas.find((item) => String(item.id) === String(id)) ||
  rejeitar("Não foi possível localizar esta Reabertura de Fechamento.");

const validar = (dados: CadastroReabertura) => {
  if (!calendarios.some((item) => item.id === dados.tipoCalendarioId)) {
    rejeitar("Não foi possível localizar o Tipo de Calendário.");
  }
  if (paraDia(dados.inicio)?.isAfter(paraDia(dados.fim), "day")) {
    rejeitar("A data início não pode ser maior que a data fim.");
  }
  const sobreposta = encontrarReaberturaSobreposta(dados, reaberturas);
  if (sobreposta) rejeitar(mensagemReaberturaSobreposta(sobreposta));
};

export const fechamentoReaberturaMock: FonteFechamentoReabertura = {
  listarCalendarios: async (descricao = "") => {
    const texto = descricao.trim().toLocaleLowerCase("pt-BR");
    return responder(
      calendarios.filter((item) =>
        item.descricao.toLocaleLowerCase("pt-BR").includes(texto),
      ),
    );
  },
  listarDres: async () => responder(dres),
  listarUes: async (dreCodigo) => responder(uesPorDre[dreCodigo] ?? []),
  // Como no SGP, cada consulta traz só o contexto filtrado: rede, DRE ou UE.
  listar: async (pagina, registros, filtro) => {
    const filtradas = reaberturas.filter(
      (item) =>
        item.tipoCalendarioId === filtro.tipoCalendarioId &&
        (item.dreCodigo ?? "") === (filtro.dreCodigo ?? "") &&
        (item.ueCodigo ?? "") === (filtro.ueCodigo ?? ""),
    );
    return responder({
      items: filtradas.slice((pagina - 1) * registros, pagina * registros),
      totalRegistros: filtradas.length,
    });
  },
  obterPorId: async (id) => responder(obterReabertura(id)),
  salvar: async (dados) => {
    if (dados.id !== undefined) obterReabertura(dados.id);
    validar(dados);
    return responder(
      dados.id === undefined
        ? "Reabertura de Fechamento cadastrada com sucesso."
        : "Reabertura de Fechamento alterada com sucesso.",
    );
  },
  deletar: async (ids) => {
    if (!ids.length) {
      rejeitar("Não foram localizados fechamento(s) válido(s) para exclusão.");
    }
    ids.forEach(obterReabertura);
    return responder("Exclusão efetuada com sucesso.");
  },
};
