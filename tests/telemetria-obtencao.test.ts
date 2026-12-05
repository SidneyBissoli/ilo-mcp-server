/**
 * A medição de OBTENÇÃO na linha de telemetria (contrato de proveniência 2.0,
 * tempo 1): blob11 = anomalias superadas, double4 = idas à OIT, double5 =
 * tentativas — posições fixas do portfólio (`colunasDeObtencao` do
 * `@sbissoli/mcp-telemetry`).
 *
 * A ponte que este arquivo prova: o registrador grava a linha DEPOIS de a tool
 * sair; a medição tem de ser lida do coletor de rede antes disso
 * (`usage-wrap.ts` para as `ilo_*`, o `withinCall` de
 * `tools/deep-research.ts` para `search`/`fetch`). Pelo servidor INTEIRO,
 * fetch dublado como em `upstream.test.ts`.
 *
 * E, desde o tempo 2 (contrato 2.0, 04/12/2026), o fio NÃO leva a medição: sem
 * `retrieval` no `structuredContent`, no `_meta` e sem a linha de obtenção no
 * rodapé — a mesma medição chega só à telemetria.
 */

import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport } from "@modelcontextprotocol/server";
import { withAnalytics, type RequestTag } from "../src/analytics.js";
import { MemoryCache } from "../src/cli.js";
import { InMemoryCatalog } from "../src/ilostat/catalog-memory.js";
import { upstreamIo } from "../src/ilostat/upstream.js";
import { buildServer } from "../src/server.js";
import { resetIndex } from "../src/tools/deep-research.js";
import type { Env } from "../src/types.js";

const FLOW = "DF_UNE_DEAP_SEX_AGE_RT";

function structureMessage() {
  return {
    data: {
      dataflows: [
        {
          id: FLOW,
          version: "1.0",
          agencyID: "ILO",
          name: "Unemployment rate by sex and age",
          annotations: [{ type: "LAST_UPDATE", title: "31/07/2026 20:54:15" }],
        },
      ],
      dataStructures: [
        {
          dataStructureComponents: {
            dimensionList: {
              dimensions: [
                { id: "REF_AREA", localRepresentation: { enumeration: "urn:x:Codelist=ILO:CL_AREA(1.0)" } },
                { id: "FREQ", localRepresentation: { enumeration: "urn:x:Codelist=ILO:CL_FREQ(1.0)" } },
                { id: "SEX", localRepresentation: { enumeration: "urn:x:Codelist=ILO:CL_SEX(1.0)" } },
              ],
              timeDimensions: [{ id: "TIME_PERIOD" }],
            },
          },
        },
      ],
      codelists: [],
    },
  };
}

function dataMessage() {
  return {
    data: {
      structure: {
        name: "Unemployment rate by sex and age",
        dimensions: {
          series: [
            { id: "REF_AREA", values: [{ id: "BRA" }] },
            { id: "SEX", values: [{ id: "SEX_T" }] },
          ],
          observation: [{ id: "TIME_PERIOD", values: [{ id: "2023" }, { id: "2024" }] }],
        },
        attributes: { observation: [] },
      },
      dataSets: [{ series: { "0:0": { observations: { "0": [7.9], "1": [6.6] } } } }],
    },
  };
}

function catalogueMessage() {
  const filler = Array.from({ length: 100 }, (_, i) => ({ id: `DF_ZZZ_${String(i).padStart(3, "0")}_NB`, name: `Filler ${i}` }));
  return {
    data: {
      dataflows: [{ id: FLOW, name: "Unemployment rate by sex and age (%)" }, ...filler].map((d) => ({
        id: d.id,
        agencyID: "ILO",
        version: "1.0",
        name: d.name,
        annotations: [{ type: "SEARCH_WEIGHT", title: "5" }],
      })),
    },
  };
}

type Route = (url: string, n: number) => Response;

function stubFetch(routes: Record<string, Route>) {
  const perRoute = new Map<string, number>();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      for (const [needle, route] of Object.entries(routes)) {
        if (url.includes(needle)) {
          const n = (perRoute.get(needle) ?? 0) + 1;
          perRoute.set(needle, n);
          return route(url, n);
        }
      }
      throw new Error(`fetch inesperado: ${url}`);
    }),
  );
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

interface DataPoint {
  indexes?: string[];
  blobs?: string[];
  doubles?: number[];
}

const TAG: RequestTag = { self: false, country: "BR", asOrg: "Claro NXT", sessao: "s-1" };

/** O servidor inteiro com o registrador da produção (`withAnalytics`) sobre um dataset falso. */
async function conectar(env: Env): Promise<{ client: Client; points: DataPoint[] }> {
  const points: DataPoint[] = [];
  const dataset = { writeDataPoint: (p?: unknown) => void points.push(p as DataPoint) } as AnalyticsEngineDataset;
  const server = buildServer(env, withAnalytics(() => {}, dataset, TAG));
  const [clientT, serverT] = InMemoryTransport.createLinkedPair();
  await server.connect(serverT);
  const client = new Client({ name: "telemetria-obtencao-test", version: "0.0.0" });
  await client.connect(clientT);
  return { client, points };
}

function envMemoria(loader?: () => Promise<unknown>): Env {
  return { SDMX_CACHE: new MemoryCache(), CATALOG_MEMORY: new InMemoryCatalog(loader) };
}

/** As três colunas novas da linha: [blob11, double4, double5]. */
const obtencao = (p: DataPoint | undefined) => [p?.blobs?.[10], p?.doubles?.[3], p?.doubles?.[4]];

/** O fio sem a medição: nem no bloco, nem no `_meta`, nem no rodapé de texto. */
function semRetrievalNoFio(r: { structuredContent?: unknown; content?: unknown; _meta?: unknown }) {
  const prov = (r.structuredContent as { provenance: Record<string, unknown> }).provenance;
  expect(prov).not.toHaveProperty("retrieval");
  if ("contract_version" in prov) expect(prov.contract_version).toBe("2.0");
  expect(JSON.stringify(r._meta ?? {})).not.toContain("retrieval");
  const texto = (r.content as Array<{ text?: string }>).map((c) => c.text ?? "").join("\n");
  expect(texto).not.toMatch(/retrieval/i);
}

const microtasks = () => new Promise((resolve) => setTimeout(resolve, 0));

let sleep: MockInstance<typeof upstreamIo.sleep>;

beforeEach(() => {
  resetIndex();
  sleep = vi.spyOn(upstreamIo, "sleep").mockResolvedValue(undefined);
});

afterEach(() => {
  sleep.mockRestore();
  vi.unstubAllGlobals();
});

describe("medição de obtenção na linha da chamada de tool", () => {
  it("ilo_get_data com 503 superado: blob11 'http_5xx:1', double4 2 idas, double5 3 tentativas — e o retrieval NÃO sai no fio", async () => {
    stubFetch({
      "/dataflow/": () => json(structureMessage()),
      "/data/": (_u, n) => (n === 1 ? new Response("upstream down", { status: 503 }) : json(dataMessage())),
    });
    const { client, points } = await conectar(envMemoria());
    try {
      const r = await client.callTool({
        name: "ilo_get_data",
        arguments: { dataflow: FLOW, filters: { REF_AREA: "BRA" } },
      });
      expect(r.isError).toBeFalsy();
      await microtasks();
      expect(points).toHaveLength(1);
      const p = points[0]!;
      expect(p.blobs?.[0]).toBe("ilo_get_data");
      expect(p.blobs).toHaveLength(11);
      expect(p.doubles).toEqual([0, 0, 0, 2, 3]);
      expect(obtencao(p)).toEqual(["http_5xx:1", 2, 3]);

      // Tempo 2 (contrato 2.0): a medição instável acima não chega ao leitor —
      // nem no bloco concise, nem no `_meta`, nem como "Unstable retrieval" no rodapé.
      semRetrievalNoFio(r);
      const detailed = await client.callTool({
        name: "ilo_get_data",
        arguments: { dataflow: FLOW, filters: { REF_AREA: "BRA" }, provenance_mode: "detailed" },
      });
      semRetrievalNoFio(detailed);
    } finally {
      await client.close();
    }
  });

  it("chamada que falha depois de ir à origem: a linha de erro também leva a medição", async () => {
    stubFetch({
      "/dataflow/": () => json(structureMessage()),
      "/data/": () => new Response("gateway timeout", { status: 504 }),
    });
    const { client, points } = await conectar(envMemoria());
    try {
      const r = await client.callTool({ name: "ilo_get_data", arguments: { dataflow: FLOW, filters: { REF_AREA: "BRA" } } });
      expect(r.isError).toBe(true);
      await microtasks();
      expect(points).toHaveLength(1);
      expect(points[0]!.blobs?.[1]).toBe("error");
      expect(points[0]!.doubles?.[0]).toBe(1);
      // estrutura (1 ida limpa) + dados (504 não repete): 2 idas, 2 tentativas.
      expect(points[0]!.doubles?.slice(3)).toEqual([2, 2]);
    } finally {
      await client.close();
    }
  });

  it("chamada sem ida à origem (cache): '', 0, 0 — e nada de retrieval no fio", async () => {
    stubFetch({ "/dataflow/": () => json(structureMessage()) });
    const { client, points } = await conectar(envMemoria());
    try {
      await client.callTool({ name: "ilo_get_indicator_metadata", arguments: { dataflow: FLOW } });
      const r = await client.callTool({ name: "ilo_get_indicator_metadata", arguments: { dataflow: FLOW } });
      await microtasks();
      expect(points).toHaveLength(2);
      expect(obtencao(points[0])).toEqual(["", 1, 1]);
      expect(obtencao(points[1])).toEqual(["", 0, 0]);
      expect(points[1]!.doubles).toEqual([0, 0, 0, 0, 0]);
      semRetrievalNoFio(r);
    } finally {
      await client.close();
    }
  });

  it("catálogo do D1 (loader injetado): nada foi à origem → '', 0, 0", async () => {
    const { client, points } = await conectar(envMemoria(async () => catalogueMessage()));
    try {
      const r = await client.callTool({ name: "ilo_search_indicators", arguments: { query: "unemployment" } });
      expect(r.isError).toBeFalsy();
      await microtasks();
      expect(obtencao(points[0])).toEqual(["", 0, 0]);
    } finally {
      await client.close();
    }
  });

  it("search/fetch (registrados pelo @sbissoli/mcp-search) também levam a medição", async () => {
    stubFetch({
      "detail=allstubs": () => json(catalogueMessage()),
      "/dataflow/ILO/": () => json(structureMessage()),
    });
    const { client, points } = await conectar(envMemoria());
    try {
      const s1 = await client.callTool({ name: "search", arguments: { query: "unemployment" } });
      const s2 = await client.callTool({ name: "search", arguments: { query: "unemployment" } });
      const f1 = await client.callTool({ name: "fetch", arguments: { id: `ind:${FLOW}` } });
      for (const r of [s1, s2, f1]) expect(r.isError).toBeFalsy();
      await microtasks();
      expect(points.map((p) => p.blobs?.[0])).toEqual(["search", "search", "fetch"]);
      expect(obtencao(points[0])).toEqual(["", 1, 1]);
      expect(obtencao(points[1])).toEqual(["", 0, 0]);
      expect(obtencao(points[2])).toEqual(["", 1, 1]);
      // O fio não leva a medição da ida.
      for (const r of [s1, s2, f1]) semRetrievalNoFio(r);
    } finally {
      await client.close();
    }
  });
});
