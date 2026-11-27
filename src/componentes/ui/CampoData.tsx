import { DatePicker } from "antd";
import type { FormikProps } from "formik";
import dayjs, { type Dayjs } from "dayjs";
import { paraDia } from "../../core/datas";

type Formulario = FormikProps<Record<string, unknown>>;

export const CampoData = ({
  form,
  name,
  label,
  placeholder = "DD/MM/YYYY",
  formato = "DD/MM/YYYY",
  desabilitado,
  labelRequired,
  onChange,
  diasParaHabilitar,
  dataDesabilitada,
}: {
  form: Formulario;
  name: string;
  label?: string;
  placeholder?: string;
  formato?: string;
  desabilitado?: boolean;
  labelRequired?: boolean;
  onChange?: () => void;
  diasParaHabilitar?: string[] | null;
  dataDesabilitada?: (data: Dayjs) => boolean;
}) => {
  const valor = paraDia(form.values[name]);
  const mensagem = form.touched[name] ? (form.errors[name] as string | undefined) : undefined;

  return (
    <div className={mensagem ? "campo-invalido" : undefined}>
      {label && (
        <label className="campo-label" htmlFor={name}>
          {label}
          {labelRequired && <span className="campo-obrigatorio">*</span>}
        </label>
      )}
      <DatePicker
        id={name}
        name={name}
        format={formato}
        placeholder={placeholder}
        disabled={desabilitado}
        value={valor}
        style={{ width: "100%" }}
        showToday={false}
        disabledDate={(dataAtual) => {
          if (dataDesabilitada?.(dataAtual)) return true;
          if (!diasParaHabilitar?.length) return false;
          return !diasParaHabilitar.includes(dataAtual.format("YYYY-MM-DD"));
        }}
        onChange={(data) => {
          form.setFieldValue(name, data || "");
          form.setFieldTouched(name, true, false);
          onChange?.();
        }}
        onKeyDown={(evento) => {
          if (evento.key !== "Enter") return;
          const texto = (evento.target as HTMLInputElement).value?.trim();
          const digitada = texto ? dayjs(texto, formato, true) : null;
          if (!digitada?.isValid()) return;
          form.setFieldValue(name, digitada);
          form.setFieldTouched(name, true, false);
          onChange?.();
        }}
      />
      {mensagem && <div className="campo-erro">{mensagem}</div>}
    </div>
  );
};
