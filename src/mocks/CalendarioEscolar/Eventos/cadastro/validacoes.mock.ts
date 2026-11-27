import {
  EventoLetivo,
  StatusEvento,
  TipoEventoId,
} from "../../../../core/constantes";
import type { Evento } from "../lista/tipos";
import { tiposCalendarioMock } from "../lista/tiposCalendario.mock";
import { CENARIOS_EVENTO } from "./cenarios.mock";
import { tiposEventoCadastroMock } from "./tiposEventoCadastro.mock";
import type { PayloadEvento } from "./tipos";

const RECESSO = 11;
const ORGANIZACAO_ESCOLAR = 8;
const MS_POR_DIA = 86_400_000;

export type FalhaApi = { status: number; mensagens: string[] };

/** Contexto que a validação precisa do "banco" em memória. */
export type ContextoValidacao = {
  eventos: Evento[];
  bimestresDoEvento: (id: number) => number[];
};

const dia = (valor: Date | string | null) => {
  const data = new Date(valor ?? Date.now());
  return Date.UTC(data.getFullYear(), data.getMonth(), data.getDate()) / MS_POR_DIA;
};

// Bimestres do calendário no mock: o ano letivo vai de fevereiro a dezembro.
const periodosDoCalendario = (tipoCalendarioId: number) => {
  const ano = tiposCalendarioMock.find((c) => c.id === tipoCalendarioId)?.anoLetivo;
  if (!ano) return [];
  const intervalo = (inicio: string, fim: string) => ({
    inicio: dia(`${ano}-${inicio}T00:00:00`),
    fim: dia(`${ano}-${fim}T00:00:00`),
  });
  return [
    intervalo("02-03", "04-30"),
    intervalo("05-01", "07-11"),
    intervalo("08-01", "09-30"),
    intervalo("10-01", "12-19"),
  ];
};

const falha = (...mensagens: string[]): FalhaApi => ({ status: 400, mensagens });

const sobrepoe = (evento: Evento, inicio: number, fim: number) =>
  dia(evento.dataInicio) <= fim && dia(evento.dataFim) >= inicio;

const outrosEventos = (ctx: ContextoValidacao, tipoCalendarioId: number, id: number) =>
  ctx.eventos.filter((e) => e.tipoCalendarioId === tipoCalendarioId && e.id !== id);

const validarLiberacaoDeBoletim = (
  payload: PayloadEvento,
  id: number,
  ctx: ContextoValidacao,
): FalhaApi | null => {
  const bimestres = (payload.bimestre ?? []).map(Number);
  const jaCadastrados = outrosEventos(ctx, Number(payload.tipoCalendarioId), id)
    .filter((e) => e.tipoEvento.descricao === "Entrega de boletim")
    .flatMap((e) => ctx.bimestresDoEvento(e.id));
  const repetidos = bimestres.filter((b) => jaCadastrados.includes(b));
  if (repetidos.length > 1)
    return falha(
      `Os bimestres ${repetidos.join(",")}  já estão cadastrados em outro evento para esse calendário`,
    );
  if (repetidos.length === 1)
    return falha(
      `O bimestre ${repetidos[0]}  já está cadastrado em outro evento para esse calendário`,
    );
  return null;
};

const validarLiberacaoExcepcional = (
  payload: PayloadEvento,
  dentroDoPeriodo: boolean,
): FalhaApi | null => {
  if (!payload.dreId) return falha("Para este tipo de evento, deve ser informado uma Dre.");
  if (!payload.ueId) return falha("Para este tipo de evento, deve ser informado uma Ue.");
  if (!dentroDoPeriodo && !payload.DataConfirmada)
    return {
      status: 602,
      mensagens: [
        "Esta data é fora do período escolar, tem certeza que deseja manter esta data? (Sim/Não).",
      ],
    };
  return null;
};

const validarDatas = (
  payload: PayloadEvento,
  id: number,
  ctx: ContextoValidacao,
  descricaoDoTipo: string,
  tipoId: number,
): FalhaApi | null => {
  const calendarioId = Number(payload.tipoCalendarioId);
  const inicio = dia(payload.dataInicio);
  const fim = dia(payload.dataFim ?? payload.dataInicio);
  const dentroDoPeriodo = periodosDoCalendario(calendarioId).some(
    (p) => p.inicio <= inicio && p.fim >= fim,
  );

  if (tipoId === TipoEventoId.LiberacaoExcepcional)
    return validarLiberacaoExcepcional(payload, dentroDoPeriodo);
  if (tipoId === RECESSO) return null;

  if (!dentroDoPeriodo)
    return tipoId === ORGANIZACAO_ESCOLAR
      ? null
      : falha(
          `O tipo de evento '${descricaoDoTipo}' não pode ser cadastrado fora do período escolar.`,
        );

  if (payload.letivo !== EventoLetivo.Sim) return null;
  const coincidentes = outrosEventos(ctx, calendarioId, id).filter((e) =>
    sobrepoe(e, inicio, fim),
  );
  if (coincidentes.some((e) => e.tipoEvento.descricao === "Feriado"))
    return falha("Não é possível cadastrar o evento pois há feriado na data selecionada.");
  if (coincidentes.some((e) => e.tipoEvento.descricao === "Suspensão de atividades"))
    return falha(
      "Não é possível cadastrar o evento pois há evento de suspensão de atividades na data informada.",
    );
  return null;
};

const ehDoCenario = (lista: readonly number[], id: number) => lista.includes(id);

/** Validações do cadastro e da alteração, com as mensagens do SGP. */
export const validarSalvar = (
  id: number,
  payload: PayloadEvento,
  ctx: ContextoValidacao,
): FalhaApi | null => {
  const tipoId = Number(payload.tipoEventoId);
  const tipo = tiposEventoCadastroMock.find((t) => t.id === tipoId);

  if (tipoId === TipoEventoId.LiberacaoBoletim && !payload.bimestre?.length)
    return falha(
      "Ao menos um bimestre deve ser selecionado para um evento do tipo Liberação do Boletim",
    );
  if (!tipo) return falha("O tipo do evento deve ser informado.");
  if (!tiposCalendarioMock.some((c) => c.id === Number(payload.tipoCalendarioId)))
    return falha("Calendário não encontrado.");
  if (
    payload.recorrenciaEventos &&
    payload.dataFim &&
    dia(payload.dataFim) !== dia(payload.dataInicio)
  )
    return falha("A recorrência somente é permitida quando o evento possui data única.");

  const datas = validarDatas(payload, id, ctx, tipo.descricao, tipoId);
  if (datas) return datas;
  return tipoId === TipoEventoId.LiberacaoBoletim
    ? validarLiberacaoDeBoletim(payload, id, ctx)
    : null;
};

/** Bloqueios da alteração de um evento já cadastrado. */
export const validarAlteracao = (id: number, evento: Evento | undefined): FalhaApi | null => {
  if (!evento) return falha("Não foi possível obter o evento");
  if (ehDoCenario(CENARIOS_EVENTO.semPermissaoPorPerfil, id))
    return falha("O seu perfil de usuário não permite a alteração desse evento");
  if (evento.status === StatusEvento.AguardandoAprovacao)
    return falha("Não é possível editar um evento em aprovação");
  return null;
};

/** Bloqueios da exclusão: cada evento recusado entra nas mensagens. */
export const validarExclusao = (ids: number[]): FalhaApi | null => {
  const mensagens = ids.flatMap((id) => {
    if (ehDoCenario(CENARIOS_EVENTO.comComunicadoVigente, id))
      return [`Existem comunicados vigentes vinculados para o evento ID: ${id}`];
    if (ehDoCenario(CENARIOS_EVENTO.semPermissaoPorPerfil, id))
      return [`O seu perfil de usuário não permite a exclusão do evento ID: ${id}`];
    return [];
  });
  return mensagens.length ? falha(...mensagens) : null;
};
