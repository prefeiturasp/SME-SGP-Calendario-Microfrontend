import { dayjs } from "../core/datas";
import {
  ANO_FERIADO_FIXO,
  CODIGO_NOME_DUPLICADO,
  DESCRICOES_ABRANGENCIA,
  DESCRICOES_TIPO,
  MENSAGENS_TIPO_FERIADO as MENSAGENS,
  TAMANHO_NOME_FERIADO,
  TIPO_FERIADO_FIXO,
  caiEm29DeFevereiro,
  criarRecusa,
  criarRecusaComCodigo,
  dataFeriadoParaEnvio,
} from "../core/tipoFeriado";
import type {
  AbrangenciaFeriado,
  ConsultaTiposFeriado,
  DadosTipoFeriado,
  FonteTiposFeriado,
  PaginaTiposFeriado,
  TipoFeriado,
  TipoFeriadoDetalhe,
} from "../core/tipoFeriado";

const AUTOR = "Usuário de demonstração";
const RF = "0000000";
const CRIADO_EM = "2026-01-19T15:55:00";
const ANO_MOVEL = 2026;

const agora = () => dayjs().format("YYYY-MM-DDTHH:mm:ss");

// Dados das referências visuais, sem representar um calendário legal vigente.
const referencias: ReadonlyArray<[string, AbrangenciaFeriado, string]> = [
  ["Confraternização universal", 1, "01-01"],
  ["Aniversário de São Paulo", 3, "01-25"],
  ["Tiradentes", 1, "04-21"],
  ["Dia do trabalhador", 1, "05-01"],
  ["Revolução constitucionalista", 2, "07-09"],
  ["Independência", 1, "09-07"],
  ["Nossa Senhora Aparecida", 1, "10-12"],
  ["Finados", 1, "11-02"],
  ["Proclamação da república", 1, "11-15"],
  ["Consciência Negra (Municipal)", 3, "11-20"],
];

export const codigoDoMock = (numero: number) =>
  `00000000-0000-4000-8000-${String(numero).padStart(12, "0")}`;

const COM_EVENTOS = new Set([codigoDoMock(1), codigoDoMock(3)]);

type RegistroMock = TipoFeriadoDetalhe & { excluido: boolean; numero: number };

const doisDigitos = (valor: number) => String(valor).padStart(2, "0");

const criarRegistrosIniciais = (): RegistroMock[] => {
  const fixos = referencias.map(([nome, abrangencia, diaMes], indice) => ({
    numero: indice + 1,
    nome,
    abrangencia,
    tipo: TIPO_FERIADO_FIXO,
    dataFeriado: `${ANO_FERIADO_FIXO}-${diaMes}`,
  }));
  const abrangencias: AbrangenciaFeriado[] = [1, 2, 3];
  const complementos = Array.from({ length: 30 }, (_, indice) => {
    const tipo: TipoFeriado = indice % 2 === 0 ? 2 : 1;
    const ano = tipo === TIPO_FERIADO_FIXO ? ANO_FERIADO_FIXO : ANO_MOVEL;
    return {
      numero: indice + 11,
      nome: `Feriado de demonstração ${indice + 11}`,
      abrangencia: abrangencias[indice % abrangencias.length],
      tipo,
      dataFeriado: `${ano}-${doisDigitos((indice % 12) + 1)}-${doisDigitos((indice % 28) + 1)}`,
    };
  });
  return [...fixos, ...complementos].map((registro) => ({
    ...registro,
    id: codigoDoMock(registro.numero),
    ativo: true,
    possuiEventos: COM_EVENTOS.has(codigoDoMock(registro.numero)),
    criadoEm: CRIADO_EM,
    criadoPor: AUTOR,
    criadoRf: RF,
    excluido: false,
  }));
};

let registros = criarRegistrosIniciais();

export const reiniciarTiposFeriadoMock = () => {
  registros = criarRegistrosIniciais();
};

const rejeitar = (status: number, ...mensagens: string[]): never => {
  throw criarRecusa(status, ...mensagens);
};

const rejeitarNomeDuplicado = (nome: string): never => {
  throw criarRecusaComCodigo(409, CODIGO_NOME_DUPLICADO, [MENSAGENS.nomeDuplicado(nome)]);
};

const paraDetalhe = ({
  excluido: _excluido,
  numero: _numero,
  ...detalhe
}: RegistroMock): TipoFeriadoDetalhe => structuredClone(detalhe);

const normalizarNome = (nome: string) => nome.trim().toLocaleLowerCase("pt-BR");

const validar = (dados: DadosTipoFeriado): DadosTipoFeriado => {
  const nome = typeof dados.nome === "string" ? dados.nome.trim() : "";
  if (!nome) rejeitar(400, MENSAGENS.nomeObrigatorio);
  if (nome.length > TAMANHO_NOME_FERIADO) rejeitar(400, MENSAGENS.nomeTamanho);
  if (typeof dados.abrangencia !== "number" || !(dados.abrangencia in DESCRICOES_ABRANGENCIA)) {
    rejeitar(400, MENSAGENS.abrangencia);
  }
  if (typeof dados.tipo !== "number" || !(dados.tipo in DESCRICOES_TIPO)) {
    rejeitar(400, MENSAGENS.tipo);
  }
  const data =
    typeof dados.dataFeriado === "string" ? dayjs(dados.dataFeriado, "YYYY-MM-DD", true) : null;
  if (!data?.isValid()) return rejeitar(400, MENSAGENS.dataFeriado);
  if (dados.tipo === TIPO_FERIADO_FIXO && caiEm29DeFevereiro(data)) {
    rejeitar(400, MENSAGENS.data29Fevereiro);
  }
  if (typeof dados.ativo !== "boolean") rejeitar(400, MENSAGENS.ativo);
  return {
    nome,
    abrangencia: dados.abrangencia,
    tipo: dados.tipo,
    dataFeriado: dataFeriadoParaEnvio(data, dados.tipo),
    ativo: dados.ativo,
  };
};

const ano = (dataFeriado: string) => dataFeriado.slice(0, 4);

const nomeEmUso = (dados: DadosTipoFeriado, ignorarId?: string) =>
  registros.some(
    (registro) =>
      !registro.excluido &&
      registro.id !== ignorarId &&
      registro.tipo === dados.tipo &&
      normalizarNome(registro.nome) === normalizarNome(dados.nome) &&
      (dados.tipo === TIPO_FERIADO_FIXO || ano(registro.dataFeriado) === ano(dados.dataFeriado))
  );

const buscarRegistro = (id: string) =>
  registros.find((registro) => registro.id === id && !registro.excluido);

const obterRegistro = (id: string) => buscarRegistro(id) ?? rejeitar(404, MENSAGENS.naoEncontrado);

const listar = async (consulta: ConsultaTiposFeriado): Promise<PaginaTiposFeriado> => {
  const nome = normalizarNome(consulta.nome);
  const filtrados = registros.filter(
    (item) =>
      !item.excluido &&
      item.ativo &&
      (!consulta.abrangencia || item.abrangencia === consulta.abrangencia) &&
      (!consulta.tipo || item.tipo === consulta.tipo) &&
      item.nome.toLocaleLowerCase("pt-BR").includes(nome)
  );
  const inicio = (consulta.pagina - 1) * consulta.tamanhoPagina;

  return {
    total: filtrados.length,
    itens: filtrados.slice(inicio, inicio + consulta.tamanhoPagina).map((item) => ({
      id: item.id,
      nome: item.nome,
      descricaoAbrangencia: DESCRICOES_ABRANGENCIA[item.abrangencia],
      descricaoTipo: DESCRICOES_TIPO[item.tipo],
    })),
  };
};

const cadastrar = async (dados: DadosTipoFeriado): Promise<TipoFeriadoDetalhe> => {
  const validos = validar(dados);
  if (nomeEmUso(validos)) rejeitarNomeDuplicado(validos.nome);
  const numero = Math.max(0, ...registros.map((item) => item.numero)) + 1;
  const registro: RegistroMock = {
    ...validos,
    numero,
    id: codigoDoMock(numero),
    possuiEventos: false,
    criadoEm: agora(),
    criadoPor: AUTOR,
    criadoRf: RF,
    excluido: false,
  };
  registros = [...registros, registro];
  return paraDetalhe(registro);
};

const alterar = async (id: string, dados: DadosTipoFeriado): Promise<TipoFeriadoDetalhe> => {
  const atual = obterRegistro(id);
  if (atual.possuiEventos) rejeitar(409, MENSAGENS.comEventos(atual.nome));
  const validos = validar(dados);
  if (nomeEmUso(validos, id)) rejeitarNomeDuplicado(validos.nome);
  const registro: RegistroMock = {
    ...atual,
    ...validos,
    alteradoEm: agora(),
    alteradoPor: AUTOR,
    alteradoRf: RF,
  };
  registros = registros.map((item) => (item.id === id ? registro : item));
  return paraDetalhe(registro);
};

const excluir = async (ids: string[]): Promise<void> => {
  const recusas = ids.flatMap((id) => {
    const registro = buscarRegistro(id);
    if (!registro) {
      return [
        { status: 404, mensagem: MENSAGENS.naoEncontrado, noLote: MENSAGENS.selecionadoNaoEncontrado },
      ];
    }
    if (registro.possuiEventos) {
      const mensagem = MENSAGENS.comEventos(registro.nome);
      return [{ status: 409, mensagem, noLote: mensagem }];
    }
    return [];
  });
  if (ids.length === 1 && recusas.length) rejeitar(recusas[0].status, recusas[0].mensagem);
  if (recusas.length) {
    rejeitar(
      409,
      MENSAGENS.exclusaoNaoPermitida,
      ...new Set(recusas.map((recusa) => recusa.noLote))
    );
  }
  const excluidos = new Set(ids);
  const alteradoEm = agora();
  registros = registros.map((registro) =>
    excluidos.has(registro.id)
      ? { ...registro, excluido: true, alteradoEm, alteradoPor: AUTOR, alteradoRf: RF }
      : registro
  );
};

export const tipoFeriadoMock: FonteTiposFeriado = {
  listar,
  obter: async (id) => paraDetalhe(obterRegistro(id)),
  cadastrar,
  alterar,
  excluir,
};
