import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { validateFixtures } from "@sbissoli/mcp-evals";
import { CATALOG } from "../../evals/catalog.js";
import { FIXTURES } from "../../evals/fixtures/queries.js";

describe("evals: catálogo e fixtures", () => {
  it("o catálogo vivo captura exatamente as 6 tools do servidor", () => {
    expect([...CATALOG.toolNames].sort()).toEqual([
      "fetch",
      "ilo_get_data",
      "ilo_get_indicator_metadata",
      "ilo_list_dimension_values",
      "ilo_search_indicators",
      "search",
    ]);
  });

  it("toda tool tem descrição não-vazia e schema de entrada", () => {
    for (const t of CATALOG.tools) {
      expect(t.description.length, t.name).toBeGreaterThan(40);
      expect(t.inputSchema, t.name).toBeTruthy();
    }
  });

  it("todo id de dataflow citado nas consultas existe no catálogo da OIT", () => {
    // DF_EAR_4MTH_SEX_ECO_CUR_NB ficou de 07/08 a 02/12/2026 em duas consultas sem nunca ter
    // existido (achado em 02/12/2026): pergunta com id falso mede a escolha sobre uma premissa errada.
    const catalogo = new Set(readFileSync("tests/fixtures/catalog-ids.txt", "utf8").split(/\r?\n/));
    const citados = FIXTURES.flatMap((f) => f.query.match(/DF_[A-Z0-9_]+/g) ?? []);
    expect(citados.length).toBeGreaterThan(5);
    expect(citados.filter((id) => !catalogo.has(id))).toEqual([]);
  });

  it("fixtures válidas contra o catálogo vivo (sinal offline de regressão)", () => {
    expect(
      validateFixtures(FIXTURES, CATALOG, { minFixtures: 20, maxFixtures: 40, minAreas: 3 }),
    ).toEqual([]);
  });
});
