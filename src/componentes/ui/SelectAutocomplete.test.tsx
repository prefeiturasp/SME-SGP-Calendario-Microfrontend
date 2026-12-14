import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SelectAutocomplete } from "./SelectAutocomplete";

const LISTA = [
  { id: 1, descricao: "Calendário Fictício A" },
  { id: 2, descricao: "Calendário Fictício B" },
];

const renderizar = () => {
  const props = { onSelect: vi.fn(), onChange: vi.fn(), handleSearch: vi.fn() };
  render(<SelectAutocomplete id="campo" label="Calendário" lista={LISTA} {...props} />);
  return { ...props, campo: screen.getByRole("combobox") };
};

describe("SelectAutocomplete", () => {
  it("busca ao digitar", () => {
    const { campo, onChange, handleSearch } = renderizar();

    fireEvent.change(campo, { target: { value: "Fic" } });

    expect(onChange).toHaveBeenCalledWith("Fic");
    expect(handleSearch).toHaveBeenCalledWith("Fic");
  });

  it("não busca ao escolher uma opção, para a lista continuar completa", async () => {
    const { campo, onSelect, handleSearch } = renderizar();

    fireEvent.mouseDown(campo);
    fireEvent.click(await screen.findByText("Calendário Fictício B"));

    expect(onSelect).toHaveBeenCalledWith("Calendário Fictício B");
    expect(handleSearch).not.toHaveBeenCalled();
  });
});
