/**
 * Os casos amplos dos portões de tamanho e de teto (`tests/live/tamanho.live.test.ts`); a guarda de
 * cobertura (`tests/tool-coverage.test.ts`) exige um para cada tool que anuncia `limit`.
 */

import type { CasoAmplo } from "@sbissoli/mcp-tool-tests";

/** O pior caso plausível de cada tool (as que não têm `limit` respondem um item só). */
export const CASOS_AMPLOS: CasoAmplo[] = [
  // Dois países, dez anos, sem filtro de sexo nem idade: a consulta que o modelo faz ao "comparar".
  {
    tool: "ilo_get_data",
    args: { dataflow: "DF_UNE_DEAP_SEX_AGE_RT", filters: { REF_AREA: ["BRA", "ARG"] }, start_period: "2010", end_period: "2019" },
  },
  { tool: "ilo_search_indicators", args: { query: "employment" } },
  { tool: "ilo_list_dimension_values", args: { dataflow: "DF_EMP_TEMP_SEX_AGE_NB", dimension: "REF_AREA" } },
];
