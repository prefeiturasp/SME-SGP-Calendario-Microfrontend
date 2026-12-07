const decodificarBase64Url = (trecho: string) => {
  const base64 = trecho.replaceAll("-", "+").replaceAll("_", "/");
  const binario = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
  const bytes = Uint8Array.from(binario, (caractere) => caractere.codePointAt(0) ?? 0);
  return new TextDecoder().decode(bytes);
};

// A assinatura e a validade são conferidas pelo backend; aqui o token só orienta a interface.
export const lerRolesDoToken = (token?: string | null): string[] => {
  const payload = token?.split(".")[1];
  if (!payload) return [];
  try {
    const { roles } = JSON.parse(decodificarBase64Url(payload)) as { roles?: unknown };
    const lista: unknown[] = Array.isArray(roles) ? roles : [roles];
    return lista
      .filter((role) => typeof role === "string" || typeof role === "number")
      .map(String);
  } catch {
    return [];
  }
};
