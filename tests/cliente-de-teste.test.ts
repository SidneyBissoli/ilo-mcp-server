import { afterAll, describe, expect, it } from "vitest";
import { fecharCliente, nomesDasTools } from "./support/chamar-tool.js";

// Prova de que o cliente comum (@sbissoli/mcp-tool-tests) enxerga o servidor real. Sem rede: só
// tools/list. O teto do ilo_get_data (limit/offset) entra quando o cliente comum aceitar o nome
// do parâmetro (hoje só lê `limite`).
describe("cliente de teste sobre o buildServer real", () => {
  afterAll(() => fecharCliente());

  it("lista as seis tools", async () => {
    expect((await nomesDasTools()).sort()).toEqual([
      "fetch",
      "ilo_get_data",
      "ilo_get_indicator_metadata",
      "ilo_list_dimension_values",
      "ilo_search_indicators",
      "search",
    ]);
  });
});
