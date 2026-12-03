/**
 * Os casos de cada tool, com o CONTEÚDO conferido: a tabela única por trás de três das quatro camadas
 * de teste (plano do portfólio de 29/11/2026, aqui desde 02/12/2026; até então o smoke do deploy
 * chamava três das seis tools e os testes por tool rodavam sobre mocks escritos à mão):
 *
 *  - camada 1, guarda de cobertura (`tests/tool-coverage.test.ts`): toda tool do `tools/list` tem caso
 *    aqui, gravação, consulta de escolha (4a) e pergunta de resposta (4b);
 *  - camada 2, ao vivo (`tests/live/tools-live.live.test.ts`): cada caso contra a API SDMX real da
 *    OIT — vermelho lá e verde na reprodução = a FONTE mudou;
 *  - camada 3, reprodução (`tests/tools/tool-replay.test.ts`): cada caso dentro do `npm test`, contra a
 *    resposta GRAVADA da fonte (`tests/fixtures/tools/<id>.json[.gz]`, escrita só por
 *    `scripts/record-tool-fixtures.ts`) — vermelho lá = o NOSSO código.
 *
 * O `check` afirma o que um leitor usaria (o código, o valor, o nome, a ausência de uma resposta
 * errada), nunca só "não deu isError". Os argumentos são fixos e no passado. A OIT revisa valores
 * publicados (cabeçalho do servidor), então valor vira FAIXA ou RELAÇÃO (2017 acima de 2015, a
 * recessão), e o que não muda (código, rótulo, dimensão, ordem) é afirmado exato.
 *
 * Vários checks guardam defeitos achados pelas sondas de 02/12/2026: a projeção sem marca
 * (`period_after_release`), a pesquisa de origem descartada (PNAD Contínua), a lista sem página, o
 * apóstrofo de planilha nos rótulos de CL_AGE, "wages" sem resultado, e a área inexistente calada
 * (`BRA+XYZ` só com o Brasil, sem aviso — 1.8.1).
 *
 * Os checks usam `node:assert/strict` (não o `expect` do vitest) para o gravador importar a tabela
 * fora do vitest.
 */

import assert from "node:assert/strict";
import { algum, contem, todos, type CasoDeTool, type Json } from "@sbissoli/mcp-tool-tests";

/** De onde a tool lê: o catálogo de dataflows, a estrutura/codelists, os dados. */
export type Fonte = "catalogo" | "estrutura" | "dados";

export type ToolCase = CasoDeTool<Fonte>;

/** Linhas em ordem estável: dimensão a dimensão, na ordem das colunas (`sortRows` do servidor). */
function emOrdem(rows: Json[], colunas: string[]): boolean {
  const dims = colunas.filter((c) => c !== "value");
  for (let i = 1; i < rows.length; i++) {
    for (const d of dims) {
      const a = String(rows[i - 1][d] ?? "");
      const b = String(rows[i][d] ?? "");
      if (a < b) break;
      if (a > b) return false;
    }
  }
  return true;
}

const ano = (r: Json): number => Number(String(r.TIME_PERIOD).slice(0, 4));

export const TOOL_CASES: ToolCase[] = [
  // ── Catálogo ─────────────────────────────────────────────────────────────
  {
    id: "search-unemployment-rate",
    tool: "ilo_search_indicators",
    args: { query: "unemployment rate", limit: 10 },
    fontes: ["catalogo"],
    protege: "a taxa de desemprego por sexo e idade está entre os 10 primeiros, e a lista pagina",
    check: (s) => {
      assert.ok(s.total_matches >= 40, `total_matches ${s.total_matches}`);
      assert.equal(s.showing, 10);
      assert.equal(s.indicators.length, 10);
      algum(s.indicators, (i: Json) => i.id === "DF_UNE_DEAP_SEX_AGE_RT", "DF_UNE_DEAP_SEX_AGE_RT");
      todos(s.indicators, (i: Json) => /unemployment/i.test(i.name), "todos de desemprego");
      assert.equal(s.has_more, true);
      assert.equal(s.next_offset, 10);
    },
  },
  {
    id: "search-wages-vocabulary",
    tool: "ilo_search_indicators",
    args: { query: "wages", limit: 10 },
    fontes: ["catalogo"],
    protege: '"wages" (a OIT diz earnings) acha os rendimentos e diz a tradução',
    check: (s) => {
      assert.ok(s.total_matches >= 50, `total_matches ${s.total_matches}`);
      algum(s.vocabulary_notes, (n: Json) => /earnings/.test(n), "nota de vocabulário com earnings");
      todos(s.indicators, (i: Json) => /earnings|wage/i.test(i.name), "todos de rendimento");
    },
  },
  // ── Estrutura ────────────────────────────────────────────────────────────
  {
    id: "metadata-une-deap",
    tool: "ilo_get_indicator_metadata",
    args: { dataflow: "DF_UNE_DEAP_SEX_AGE_RT" },
    fontes: ["estrutura"],
    protege: "as 5 dimensões do desemprego, na ordem da chave SDMX, com as codelists",
    check: (s) => {
      assert.equal(s.id, "DF_UNE_DEAP_SEX_AGE_RT");
      assert.match(s.name, /^Unemployment rate by sex and age$/);
      assert.deepEqual(
        s.dimensions.map((d: Json) => `${d.id}:${d.codelist}`),
        ["REF_AREA:CL_AREA", "FREQ:CL_FREQ", "MEASURE:CL_MEASURE", "SEX:CL_SEX", "AGE:CL_AGE"],
      );
      assert.equal(s.time_dimension, "TIME_PERIOD");
      assert.match(String(s.data_vintage), /^\d{4}-\d{2}-\d{2}$/);
    },
  },
  {
    id: "dimension-area-brazil",
    tool: "ilo_list_dimension_values",
    args: { dataflow: "DF_UNE_DEAP_SEX_AGE_RT", dimension: "REF_AREA", search: "Brazil" },
    fontes: ["estrutura"],
    protege: "o nome Brazil resolve para o código BRA, e só ele",
    check: (s) => {
      assert.equal(s.codelist, "CL_AREA");
      assert.equal(s.total_codes, 1);
      assert.deepEqual(s.values, [{ id: "BRA", name: "Brazil" }]);
    },
  },
  {
    id: "dimension-age-sem-apostrofo",
    tool: "ilo_list_dimension_values",
    args: { dataflow: "DF_UNE_DEAP_SEX_AGE_RT", dimension: "AGE" },
    fontes: ["estrutura"],
    protege: "as faixas etárias de CL_AGE, sem o apóstrofo de planilha nos rótulos",
    check: (s) => {
      assert.ok(s.total_codes >= 50, `total_codes ${s.total_codes}`);
      assert.equal(s.has_more, false);
      todos(s.values, (v: Json) => !String(v.name).startsWith("'"), "nenhum rótulo com apóstrofo");
      algum(s.values, (v: Json) => v.id === "AGE_YTHADULT_YGE15" && v.name === "15+", "AGE_YTHADULT_YGE15 = 15+");
      algum(s.values, (v: Json) => v.id === "AGE_YTHADULT_Y15-24" && v.name === "15-24", "AGE_YTHADULT_Y15-24 = 15-24");
    },
  },
  // ── Dados ────────────────────────────────────────────────────────────────
  {
    id: "data-une-bra-2015-2019",
    tool: "ilo_get_data",
    args: {
      dataflow: "DF_UNE_DEAP_SEX_AGE_RT",
      filters: { REF_AREA: "BRA", SEX: "SEX_T", AGE: "AGE_YTHADULT_YGE15" },
      start_period: "2015",
      end_period: "2019",
    },
    fontes: ["estrutura", "dados"],
    protege: "desemprego do Brasil 2015–2019: 5 anos em ordem, em %, da PNAD Contínua, 2017 acima de 2015",
    check: (s) => {
      assert.equal(s.total_rows, 5);
      assert.equal(s.has_more, false);
      assert.deepEqual(s.rows.map((r: Json) => r.TIME_PERIOD), ["2015", "2016", "2017", "2018", "2019"]);
      todos(s.rows, (r: Json) => r.REF_AREA === "BRA" && r.value > 5 && r.value < 20, "BRA, entre 5% e 20%");
      todos(s.rows, (r: Json) => r.attributes?.UNIT_MEASURE?.id === "PT", "unidade = percentual");
      todos(s.rows, (r: Json) => /Cont[íi]nua/.test(r.attributes?.SOURCE?.name ?? ""), "fonte = PNAD Contínua");
      assert.ok(s.rows[2].value > s.rows[0].value, "2017 acima de 2015 (recessão)");
      assert.equal(s.provenance.license, "CC-BY-4.0");
    },
  },
  {
    id: "data-modelled-after-release",
    tool: "ilo_get_data",
    args: {
      dataflow: "DF_UNE_2EAP_SEX_AGE_RT",
      filters: { REF_AREA: "BRA", SEX: "SEX_T", AGE: "AGE_YTHADULT_YGE15" },
      start_period: "2024",
      end_period: "2027",
    },
    fontes: ["estrutura", "dados"],
    protege: "estimativa modelada: ano posterior à edição sai marcado period_after_release, com aviso",
    check: (s, texto) => {
      assert.match(s.dataflow.name, /modelled estimates/i);
      const edicao = Number(String(s.provenance.data_vintage).slice(0, 4));
      assert.ok(edicao >= 2025, `data_vintage ${s.provenance.data_vintage}`);
      todos(s.rows, (r: Json) => (ano(r) > edicao ? r.period_after_release === true : true), "posterior à edição marcado");
      todos(s.rows, (r: Json) => (ano(r) < edicao ? r.period_after_release === undefined : true), "anterior à edição sem marca");
      algum(s.rows, (r: Json) => r.period_after_release === true, "ao menos uma projeção (2027)");
      contem(texto, "had not ended at this dataflow's release", "aviso de projeção");
    },
  },
  {
    id: "data-pagina-bra-arg",
    tool: "ilo_get_data",
    args: { dataflow: "DF_UNE_DEAP_SEX_AGE_RT", filters: { REF_AREA: ["BRA", "ARG"] }, start_period: "2010", end_period: "2019" },
    fontes: ["estrutura", "dados"],
    protege: "seleção maior que a página: 50 de mais de 100, em ordem estável, com next_offset",
    check: (s) => {
      assert.ok(s.total_rows >= 100, `total_rows ${s.total_rows}`);
      assert.equal(s.rows_count, 50);
      assert.equal(s.has_more, true);
      assert.equal(s.next_offset, 50);
      assert.equal(s.rows[0].REF_AREA, "ARG");
      assert.ok(emOrdem(s.rows, s.columns), "linhas fora da ordem estável");
      contem(s.hint, "next_offset", "dica de paginação");
    },
  },
  {
    id: "data-area-inexistente-avisada",
    tool: "ilo_get_data",
    args: {
      dataflow: "DF_UNE_DEAP_SEX_AGE_RT",
      filters: { REF_AREA: ["BRA", "XYZ"], SEX: "SEX_T", AGE: "AGE_YTHADULT_YGE15" },
      start_period: "2015",
      end_period: "2019",
    },
    fontes: ["estrutura", "dados"],
    protege: "BRA+XYZ: os dados do Brasil vêm e o código XYZ é dito inexistente, não sem dado",
    check: (s) => {
      assert.equal(s.rows_count, 5);
      todos(s.rows, (r: Json) => r.REF_AREA === "BRA", "só BRA");
      contem(s.hint, 'REF_AREA code "XYZ" does not exist in CL_AREA', "aviso do código inexistente");
    },
  },
  // ── Deep Research ────────────────────────────────────────────────────────
  {
    id: "deep-research-search",
    tool: "search",
    args: { query: "youth unemployment" },
    fontes: ["catalogo"],
    protege: "a busca Deep Research devolve dataflows de desemprego juvenil com id ind:",
    check: (s) => {
      assert.ok(s.results.length >= 5, `results ${s.results.length}`);
      todos(s.results, (r: Json) => /^ind:DF_/.test(r.id), "ids ind:DF_");
      todos(s.results, (r: Json) => /unemploy/i.test(r.title), "todos de desemprego");
      algum(s.results, (r: Json) => /youth/i.test(r.title), "algum juvenil");
    },
  },
  {
    id: "deep-research-fetch",
    tool: "fetch",
    args: { id: "ind:DF_UNE_DEAP_SEX_AGE_RT" },
    fontes: ["catalogo", "estrutura"],
    protege: "o documento do dataflow traz nome, dimensões na ordem da chave e como consultar",
    check: (s) => {
      assert.equal(s.id, "ind:DF_UNE_DEAP_SEX_AGE_RT");
      assert.equal(s.title, "Unemployment rate by sex and age");
      assert.deepEqual(s.metadata.dimensions, ["REF_AREA", "FREQ", "MEASURE", "SEX", "AGE"]);
      contem(s.text, "ilo_get_data", "como consultar");
      contem(s.text, "CL_AREA", "codelist da área");
    },
  },
];
