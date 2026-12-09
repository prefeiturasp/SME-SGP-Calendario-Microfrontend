import { useEffect, useState } from "react";
import { formatarUtc, paraDia } from "../../core/datas";

export type TAuditoria = {
  criadoEm?: string;
  criadoPor?: string;
  criadoRf?: string;
  alteradoEm?: string;
  alteradoPor?: string;
  alteradoRf?: string;
};

type TAuditoriaProps = TAuditoria & {
  utilizarUTC?: boolean;
};

const textoData = (valor: string | undefined, rf?: string, autor?: string, prefixo?: string, utilizarUTC?: boolean) => {
  if (!autor) return "";
  let dia = null;

  if (valor) {
    if (utilizarUTC) {
      dia = formatarUtc(valor);
    } else {
      dia = paraDia(valor);
    }
  }

  const registro = rf && rf !== "0" ? ` (${rf})` : "";
  const quando = dia ? ` em ${dia.format("DD/MM/YYYY")} às ${dia.format("HH:mm")}` : "";
  return `${prefixo} por ${autor}${registro}${quando}`;
};

export const Auditoria = ({
  criadoEm,
  criadoPor,
  criadoRf,
  alteradoEm,
  alteradoPor,
  alteradoRf,
  utilizarUTC = true,
}: TAuditoriaProps) => {
  const [criado, setCriado] = useState(criadoEm);
  const [alterado, setAlterado] = useState(alteradoEm);

  useEffect(() => {
    if (criadoEm) setCriado(criadoEm);
  }, [criadoEm]);

  useEffect(() => {
    if (alteradoEm) setAlterado(alteradoEm);
  }, [alteradoEm]);

  return (
    <div className="auditoria">
      {criadoPor && <div>{textoData(criado, criadoRf, criadoPor, "INSERIDO", utilizarUTC)}</div>}
      {alteradoPor && <div>{textoData(alterado, alteradoRf, alteradoPor, "ALTERADO", utilizarUTC)}</div>}
    </div>
  );
};
