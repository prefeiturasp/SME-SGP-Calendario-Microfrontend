import * as Yup from 'yup';
import type {
    TDadosFormularioTipoEvento,
    TLetivoTipoEvento,
    TLocalOcorrenciaTipoEvento,
    TTipoDataTipoEvento,
} from '~/services/tipoEventoService';

export class TipoEventoValidadorFormulario {
    static readonly esquema: Yup.ObjectSchema<TDadosFormularioTipoEvento> = Yup.object({
        descricao: Yup.string()
            .trim()
            .required('Digite o nome do tipo de evento')
            .max(100, 'O nome deve ter no máximo 100 caracteres'),
        local_ocorrencia: Yup.number<TLocalOcorrenciaTipoEvento>()
            .oneOf([1, 2, 3, 4, 5], 'Local de ocorrência inválido')
            .required('Selecione um local de ocorrência'),
        letivo: Yup.number<TLetivoTipoEvento>()
            .oneOf([1, 2, 3], 'Letivo inválido')
            .required('Selecione um letivo'),
        tipo_data: Yup.number<TTipoDataTipoEvento>()
            .oneOf([1, 2], 'Tipo de data inválido')
            .required('Selecione o tipo de data'),
        concomitancia: Yup.boolean().required('Informe a concomitância'),
        dependencia: Yup.boolean().required('Informe a dependência'),
        ativo: Yup.boolean().required('Informe a situação'),
    });

    static validar(dados: unknown): TDadosFormularioTipoEvento {
        return this.esquema.validateSync(dados, { abortEarly: false });
    }

    static formatar(dados: unknown): TDadosFormularioTipoEvento {
        return this.esquema.cast(this.validar(dados), { stripUnknown: true });
    }
}