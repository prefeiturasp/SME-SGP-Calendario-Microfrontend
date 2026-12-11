import { faArrowLeft, faTrashAlt } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Tooltip } from "antd";
import type { ReactNode } from "react";

type BotaoProps = {
  id: string;
  label?: string;
  onClick?: () => void;
  disabled?: boolean;
  cor?: "roxo" | "azul" | "vermelho";
  icone?: ReactNode;
  titulo?: string;
  ariaLabel?: string;
};

export const Botao = ({
  id,
  label,
  onClick,
  disabled,
  cor = "roxo",
  icone,
  titulo,
  ariaLabel,
}: BotaoProps) => {
  const className = [
    "btn-acao",
    !disabled && `btn-${cor}`,
    label && "btn-com-texto",
  ]
    .filter(Boolean)
    .join(" ");

  const botao = (
    <button
      type="button"
      id={id}
      className={className}
      disabled={disabled}
      title={titulo}
      aria-label={ariaLabel ?? titulo}
      onClick={onClick}
    >
      {icone}
      {label}
    </button>
  );

  if (!titulo) return botao;
  // O span recebe os eventos do mouse: sem ele, o Tooltip envolve o botão desabilitado
  // e leva a classe do botão para o invólucro.
  return (
    <Tooltip title={titulo}>
      <span className="btn-acao-tooltip">{botao}</span>
    </Tooltip>
  );
};

export const BotaoVoltar = ({ onClick }: { onClick: () => void }) => (
  <Botao
    id="SGP_BUTTON_VOLTAR"
    cor="azul"
    titulo="Voltar"
    onClick={onClick}
    icone={<FontAwesomeIcon icon={faArrowLeft} className="" />}
  />
);

export const BotaoExcluir = ({
  onClick,
  disabled,
}: {
  onClick: () => void;
  disabled?: boolean;
}) => (
  <Botao
    id="SGP_BUTTON_EXCLUIR"
    cor="vermelho"
    titulo="Excluir"
    disabled={disabled}
    onClick={onClick}
    icone={<FontAwesomeIcon icon={faTrashAlt} className="" />}
  />
);
