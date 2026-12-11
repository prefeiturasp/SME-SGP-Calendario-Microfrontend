import axios from "axios";
import type { AxiosInstance, InternalAxiosRequestConfig } from "axios";
import { getCalendarioApiUrlOuProxy } from "../../config";
import { obterTokenSessao } from "./apiSgp";

export type ClienteHttp = Pick<AxiosInstance, "get" | "post" | "put" | "delete">;

// O env.js pode carregar depois deste módulo.
export const configurarRequisicao = (config: InternalAxiosRequestConfig) => {
  config.baseURL = getCalendarioApiUrlOuProxy();
  const token = obterTokenSessao();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  config.headers.Accept = "application/json";
  return config;
};

export const clienteCalendario = axios.create();
clienteCalendario.interceptors.request.use(configurarRequisicao);
