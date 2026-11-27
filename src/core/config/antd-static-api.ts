type Notificacao = (config: {
  message: string;
  description: string;
  duration: number;
  className: string;
}) => void;

type NotificacaoApi = {
  success: Notificacao;
  error: Notificacao;
  warning: Notificacao;
};

export type OpcoesConfirmacao = {
  className?: string;
  autoFocusButton?: "ok" | "cancel";
};

type ModalApi = {
  confirm: (
    config: {
      title: string;
      content: React.ReactNode | string;
      okText: string;
      cancelText: string;
      onOk: () => void;
      onCancel: () => void;
    } & OpcoesConfirmacao
  ) => void;
};

let notificationApi: NotificacaoApi | null = null;
let modalApi: ModalApi | null = null;

export const setAntdNotification = (api: NotificacaoApi | null) => {
  notificationApi = api;
};

export const getAntdNotification = () => notificationApi;

export const setAntdModal = (api: ModalApi | null) => {
  modalApi = api;
};

export const getAntdModal = () => modalApi;
