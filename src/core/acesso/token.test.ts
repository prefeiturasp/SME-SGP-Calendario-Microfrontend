import { describe, expect, it } from "vitest";
import { criarToken } from "../../mocks/tokenMock";
import { lerRolesDoToken } from "./token";

describe("leitura das permissões no token", () => {
  it("lê a lista de códigos da claim roles", () => {
    expect(lerRolesDoToken(criarToken({ roles: ["80", "81"] }))).toEqual(["80", "81"]);
  });

  it("aceita a claim com um único código e códigos numéricos", () => {
    expect(lerRolesDoToken(criarToken({ roles: "80" }))).toEqual(["80"]);
    expect(lerRolesDoToken(criarToken({ roles: [80, 83] }))).toEqual(["80", "83"]);
  });

  it("lê claims com acentuação", () => {
    expect(lerRolesDoToken(criarToken({ nome: "João Conceição", roles: ["80"] }))).toEqual(["80"]);
  });

  it("não devolve permissões sem token, sem a claim ou com token malformado", () => {
    for (const token of [undefined, null, "", "sem-pontos", "a.%%%.c", criarToken({})]) {
      expect(lerRolesDoToken(token)).toEqual([]);
    }
    expect(lerRolesDoToken(criarToken({ roles: [{ codigo: 80 }, null, true] }))).toEqual([]);
  });
});
