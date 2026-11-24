const textoDoCampo = (valor: unknown): string =>
  typeof valor === "string" || typeof valor === "number" ? String(valor) : "";

const semBarraFinal = (caminho: string) => {
  let fim = caminho.length;
  while (fim > 0 && caminho.charAt(fim - 1) === "/") fim -= 1;
  return caminho.slice(0, fim);
};

export { textoDoCampo, semBarraFinal };