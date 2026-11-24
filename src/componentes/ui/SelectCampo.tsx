import { Select, Spin } from "antd";
import {textoDoCampo} from "../../core/utils";

type Opcao = Record<string, unknown>;

export const SelectCampo = ({
  id,
  label,
  placeholder,
  lista,
  valueOption,
  valueText,
  value,
  disabled,
  carregando,
  labelRequired,
  multiple,
  showSearch,
  permiteLimpar,
  erro,
  onChange,
  allowClear,
}: {
  id: string;
  label?: string;
  placeholder?: string;
  lista: Opcao[];
  valueOption: string;
  valueText: string;
  value?: string | string[];
  disabled?: boolean;
  carregando?: boolean;
  labelRequired?: boolean;
  multiple?: boolean;
  showSearch?: boolean;
  permiteLimpar?: boolean;
  erro?: string;
  onChange: (valor: string | string[]) => void;
  allowClear?: boolean;
}) => (
  <div className={erro ? "campo-invalido" : undefined}>
    {label && (
      <label className="campo-label" htmlFor={id}>
        {label}
        {labelRequired && <span className="campo-obrigatorio">*</span>}
      </label>
    )}
    <Spin spinning={!!carregando}>
      <Select
        id={id}
        style={{ width: "100%" }}
        placeholder={placeholder}
        disabled={disabled}
        mode={multiple ? "multiple" : undefined}
        showSearch={showSearch}
        allowClear={allowClear ?? permiteLimpar}
        optionFilterProp="label"
        value={value || undefined}
        options={lista.map((item) => ({
        value: textoDoCampo(item[valueOption]),
        label: textoDoCampo(item[valueText]),
      }))}
        onChange={(selecionado) => {
          if (Array.isArray(selecionado)) onChange(selecionado.map(String));
          else onChange(selecionado == null ? "" : String(selecionado));
        }}
      />
    </Spin>
    {erro && <div className="campo-erro">{erro}</div>}
  </div>
);
