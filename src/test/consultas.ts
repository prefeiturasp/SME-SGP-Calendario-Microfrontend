import { within, type ByRoleMatcher } from "@testing-library/react";

// No jsdom, o nome acessível do *ByRole aplica todo o CSS do antd a cada busca, o que
// deixa as telas lentas na pipeline. Aqui o papel é conferido e o nome vem do aria-label
// ou do texto do elemento.
const nomeDe = (elemento: HTMLElement) =>
  (elemento.getAttribute("aria-label") ?? elemento.textContent ?? "").trim();

export const consultarPorNome = <T extends HTMLElement = HTMLElement>(
  papel: ByRoleMatcher,
  nome: string,
  container: HTMLElement = document.body
): T | null => {
  const encontrados = within(container)
    .queryAllByRole(papel, { hidden: true })
    .filter((elemento) => nomeDe(elemento) === nome);
  if (encontrados.length > 1) {
    throw new Error(`Há ${encontrados.length} elementos "${papel}" com o nome "${nome}".`);
  }
  return (encontrados[0] as T | undefined) ?? null;
};

export const porNome = <T extends HTMLElement = HTMLElement>(
  papel: ByRoleMatcher,
  nome: string,
  container?: HTMLElement
): T => {
  const elemento = consultarPorNome<T>(papel, nome, container);
  if (!elemento) throw new Error(`Nenhum elemento "${papel}" com o nome "${nome}".`);
  return elemento;
};
