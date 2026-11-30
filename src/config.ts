let urlApiInformadaPeloHost = "";
let urlApiCalendarioInformadaPeloHost = "";

const urlConfigurada = (
  informadaPeloHost: string,
  runtime: string | undefined,
  variavelVite: string | undefined,
) => {
  if (informadaPeloHost) return informadaPeloHost.replace(/\/$/, "");
  if (runtime) return runtime.replace(/\/$/, "");
  if (variavelVite) return variavelVite.replace(/\/$/, "");
  return "";
};

export const definirUrlApiSgp = (url?: string) => {
  if (url) urlApiInformadaPeloHost = url.replace(/\/$/, "");
};

export const definirUrlApiCalendario = (url?: string) => {
  if (url) urlApiCalendarioInformadaPeloHost = url.replace(/\/$/, "");
};

export const getSgpApiUrl = (): string =>
  urlConfigurada(
    urlApiInformadaPeloHost,
    globalThis.__ENV__?.VITE_SGP_API,
    import.meta.env.VITE_SGP_API,
  );

export const getCalendarioApiUrl = (): string => {
  const urlConfiguradaCalendario = urlConfigurada(
    urlApiCalendarioInformadaPeloHost,
    globalThis.__ENV__?.VITE_CALENDARIO_API,
    import.meta.env.VITE_CALENDARIO_API,
  );
  if (urlConfiguradaCalendario) return urlConfiguradaCalendario;

  const urlSgp = getSgpApiUrl();
  return urlSgp ? `${urlSgp}/v1` : "";
};

// O SGP expõe feriados em outro contrato; sem configuração, usa o proxy.
export const getCalendarioApiUrlOuProxy = (origemDoModulo: string = import.meta.url): string =>
  urlConfigurada(
    urlApiCalendarioInformadaPeloHost,
    globalThis.__ENV__?.VITE_CALENDARIO_API,
    import.meta.env.VITE_CALENDARIO_API,
  ) || new URL("/api-calendario", origemDoModulo).href;
