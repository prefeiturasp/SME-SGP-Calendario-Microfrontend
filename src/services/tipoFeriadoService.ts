import type { FonteTiposFeriado } from "../core/tipoFeriado";
import { MENSAGENS_TIPO_FERIADO, criarRecusa, ehCodigoTipoFeriado } from "../core/tipoFeriado";
import { tipoFeriadoApi } from "./tipoFeriadoApi";

export const validarIdsParaExclusao = (ids: readonly string[]): string[] => {
  if (!ids.length) throw criarRecusa(400, MENSAGENS_TIPO_FERIADO.idsObrigatorios);
  if (!ids.every(ehCodigoTipoFeriado)) {
    throw criarRecusa(400, MENSAGENS_TIPO_FERIADO.idInvalido);
  }
  return [...new Set(ids)];
};

export const criarServicoTiposFeriado = (fonte: FonteTiposFeriado): FonteTiposFeriado => ({
  listar: (consulta) => fonte.listar(consulta),
  obter: (id) => fonte.obter(id),
  cadastrar: (dados) => fonte.cadastrar(dados),
  alterar: (id, dados) => fonte.alterar(id, dados),
  excluir: async (ids) => fonte.excluir(validarIdsParaExclusao(ids)),
});

export const tipoFeriadoService = criarServicoTiposFeriado(tipoFeriadoApi);
