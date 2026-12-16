import { afterEach, describe, expect, it, vi } from "vitest";
import { getDataHandler, noticesFromRows, timePeriodLabel } from "../src/tools/data.js";
import type { ObservationRow } from "../src/ilostat/parser.js";
import type { Env } from "../src/types.js";

const ENV: Env = {}; // sem KV/D1: estrutura e dados vêm do fetch stubado

function structureMessage() {
  return {
    data: {
      dataflows: [
        {
          id: "DF_UNE_DEAP_SEX_AGE_RT",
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
        attributes: {
          observation: [{ id: "OBS_STATUS", values: [{ id: "B", name: "Break in series" }] }],
        },
      },
      dataSets: [{ series: { "0:0": { observations: { "0": [7.9, 0], "1": [6.6] } } } }],
    },
  };
}

function stubFetch(dataStatus = 200, dataBody: unknown = dataMessage()) {
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      calls.push(url);
      if (url.includes("/dataflow/")) {
        return new Response(JSON.stringify(structureMessage()), { status: 200 });
      }
      if (url.includes("/data/")) {
        return new Response(JSON.stringify(dataBody), { status: dataStatus });
      }
      throw new Error(`fetch inesperado: ${url}`);
    }),
  );
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

describe("getDataHandler", () => {
  it("consulta típica: linhas achatadas + envelope de proveniência detailed", async () => {
    const calls = stubFetch();
    const r = (await getDataHandler(ENV)({
      dataflow: "DF_UNE_DEAP_SEX_AGE_RT",
      filters: { REF_AREA: "BRA", SEX: "SEX_T" },
      start_period: "2023",
      end_period: "2024",
      provenance_mode: "detailed",
    })) as { structuredContent: Record<string, unknown> };

    const sc = r.structuredContent;
    expect(sc.rows_count).toBe(2);
    expect((sc.rows as unknown[])[0]).toEqual({
      REF_AREA: "BRA",
      SEX: "SEX_T",
      TIME_PERIOD: "2023",
      value: 7.9,
      attributes: { OBS_STATUS: { id: "B", name: "Break in series" } },
    });

    // URL canônica: chave na ordem do DSD + período — e SEM ?format= (só header Accept)
    const expectedUrl =
      "https://sdmx.ilo.org/rest/data/ILO,DF_UNE_DEAP_SEX_AGE_RT,1.0/BRA.A.SEX_T" +
      "?startPeriod=2023&endPeriod=2024";
    // A atribuição lista toda origem da resposta: os dados e a estrutura (field_sources).
    expect(sc.attribution).toEqual([
      expectedUrl,
      "https://sdmx.ilo.org/rest/dataflow/ILO/DF_UNE_DEAP_SEX_AGE_RT/latest?references=datastructure",
    ]);
    expect(calls.some((u) => u.includes("format="))).toBe(false);

    const p = sc.provenance as Record<string, unknown>;
    expect(p.contract_version).toBe("2.0");
    // Contrato 2.0: a medição de obtenção não sai na resposta. A contagem real
    // está em tests/upstream.test.ts, lida da telemetria, pelo servidor inteiro.
    expect(p).not.toHaveProperty("retrieval");
    expect(p.data_vintage).toBe("2026-07-31");
    expect((p.source as Record<string, unknown>).name).toBe("ILOSTAT");
    expect(p.dimension_key).toEqual({
      REF_AREA: "BRA",
      FREQ: "A",
      SEX: "SEX_T",
      TIME_PERIOD: "2023-2024",
    });
    expect(p.derived).toBe(false);
    expect(p.served_from_cache).toBe(false);
    expect(p.notices).toEqual(["OBS_STATUS B (Break in series): 1 observation(s)"]);
    expect((p.revision as Record<string, unknown>).status).toBe("current");
    expect(String(p.citation)).toMatch(/^International Labour Organization, ILOSTAT, /);
    expect((p.license as Record<string, unknown>).id).toBe("CC-BY-4.0");
  });

  it("modo concise (default): as 6 chaves em ordem fixa (sem retrieval, contrato 2.0), field_sources (1.2, estrutura + dados) e, da 1.3, notices (há OBS_STATUS) e revision", async () => {
    stubFetch();
    const r = (await getDataHandler(ENV)({
      dataflow: "DF_UNE_DEAP_SEX_AGE_RT",
      filters: { REF_AREA: "BRA" },
    })) as { structuredContent: Record<string, unknown> };
    expect(Object.keys(r.structuredContent.provenance as Record<string, unknown>)).toEqual([
      "source",
      "source_url",
      "data_vintage",
      "retrieved_at",
      "citation",
      "license",
      "field_sources",
      "notices",
      "revision",
    ]);
  });

  it("upstream 404 (NoResultsFound) → resposta vazia com hint, não erro", async () => {
    stubFetch(404, {});
    const r = (await getDataHandler(ENV)({
      dataflow: "DF_UNE_DEAP_SEX_AGE_RT",
      filters: { REF_AREA: "BRA" },
    })) as { structuredContent: Record<string, unknown>; isError?: boolean };
    expect(r.isError).toBeUndefined();
    expect(r.structuredContent.rows_count).toBe(0);
    expect(String(r.structuredContent.hint)).toContain("ilo_list_dimension_values");
  });

  it("upstream 504 → erro pedagógico de recorte", async () => {
    stubFetch(504, {});
    const r = (await getDataHandler(ENV)({
      dataflow: "DF_UNE_DEAP_SEX_AGE_RT",
      filters: { REF_AREA: "BRA" },
    })) as { isError?: boolean; content: Array<{ text: string }> };
    expect(r.isError).toBe(true);
    expect(r.content[0]?.text).toContain("too broad");
  });

  it("sem REF_AREA → erro pedagógico sem ir ao upstream de dados", async () => {
    const calls = stubFetch();
    const r = (await getDataHandler(ENV)({ dataflow: "DF_UNE_DEAP_SEX_AGE_RT" })) as {
      isError?: boolean;
      content: Array<{ text: string }>;
    };
    expect(r.isError).toBe(true);
    expect(r.content[0]?.text).toContain("REF_AREA is required");
    expect(calls.filter((u) => u.includes("/data/"))).toHaveLength(0);
  });
});

describe("helpers puros", () => {
  it("timePeriodLabel cobre períodos, lastN e ausência", () => {
    expect(timePeriodLabel("2015", "2024", undefined)).toBe("2015-2024");
    expect(timePeriodLabel("2015", undefined, undefined)).toBe("2015-");
    expect(timePeriodLabel(undefined, undefined, 3)).toBe("last 3 observation(s)");
    expect(timePeriodLabel(undefined, undefined, undefined)).toBeNull();
  });

  it("noticesFromRows agrega OBS_STATUS, unidade e escala (atributos técnicos ficam nas linhas)", () => {
    const thousands = { UNIT_MEASURE: { id: "PS", name: "Persons" }, UNIT_MULT: { id: "3", name: "Thousands" } };
    const rows: ObservationRow[] = [
      { dimensions: {}, value: 1, attributes: { OBS_STATUS: { id: "B", name: "Break in series" }, ...thousands } },
      { dimensions: {}, value: 2, attributes: { OBS_STATUS: { id: "B", name: "Break in series" }, ...thousands } },
      { dimensions: {}, value: 3, attributes: { OBS_STATUS: { id: "E", name: "Estimated" } } },
      { dimensions: {}, value: 4, attributes: { DECIMALS: { id: "1", name: "1" }, UNIT_MEASURE_TYPE: { id: "NB", name: "Number" } } },
      { dimensions: {}, value: 5, attributes: null },
    ];
    expect(noticesFromRows(rows)).toEqual([
      "OBS_STATUS B (Break in series): 2 observation(s)",
      "OBS_STATUS E (Estimated): 1 observation(s)",
      "UNIT_MEASURE PS (Persons): 2 observation(s)",
      "UNIT_MULT 3 (Thousands): 2 observation(s)",
    ]);
  });
});

describe("período após a edição (sonda 02/12/2026: projeção sem marca)", () => {
  // Espelha a mensagem crua medida: BRA no dataflow modelado, 2024 com OBS_STATUS R,
  // 2026–2027 sem status. A estrutura do stub tem LAST_UPDATE 31/07/2026.
  function dataComProjecao() {
    const m = dataMessage();
    m.data.structure.dimensions.observation = [
      { id: "TIME_PERIOD", values: [{ id: "2024" }, { id: "2026" }, { id: "2027" }] },
    ];
    m.data.structure.attributes.observation = [{ id: "OBS_STATUS", values: [{ id: "R", name: "Real value" }] }];
    (m.data as { dataSets: unknown }).dataSets = [{ series: { "0:0": { observations: { "0": [6.8, 0], "1": [5.4], "2": [5.2] } } } }];
    return m;
  }

  it("marca só as linhas cujo período não terminou na edição, e avisa", async () => {
    stubFetch(200, dataComProjecao());
    const r = (await getDataHandler(ENV)({
      dataflow: "DF_UNE_DEAP_SEX_AGE_RT",
      filters: { REF_AREA: "BRA", SEX: "SEX_T" },
      provenance_mode: "detailed",
    })) as { structuredContent: Record<string, unknown> };
    const rows = r.structuredContent.rows as Record<string, unknown>[];
    expect(rows.map((x) => [x.TIME_PERIOD, x.period_after_release ?? false])).toEqual([
      ["2024", false],
      ["2026", true],
      ["2027", true],
    ]);
    const notices = (r.structuredContent.provenance as Record<string, unknown>).notices as string[];
    expect(notices.some((n) => n.startsWith("2 observation(s) are for periods that had not ended") && n.includes("2026-07-31"))).toBe(true);
  });

  it("série toda observada: nenhuma marca, nenhum aviso de projeção", async () => {
    stubFetch();
    const r = (await getDataHandler(ENV)({
      dataflow: "DF_UNE_DEAP_SEX_AGE_RT",
      filters: { REF_AREA: "BRA" },
      provenance_mode: "detailed",
    })) as { structuredContent: Record<string, unknown> };
    expect((r.structuredContent.rows as Record<string, unknown>[]).some((x) => "period_after_release" in x)).toBe(false);
    const notices = (r.structuredContent.provenance as Record<string, unknown>).notices as string[];
    expect(notices.some((n) => n.includes("had not ended"))).toBe(false);
  });
});

describe("resposta vazia nomeia o código inexistente (sonda 02/12/2026: SEX \"T\")", () => {
  const vazio = { data: { structure: { dimensions: { series: [], observation: [] } }, dataSets: [{ series: {} }] } };
  const clSex = {
    data: {
      codelists: [
        {
          id: "CL_SEX",
          agencyID: "ILO",
          version: "1.0",
          name: "Sex",
          codes: [
            { id: "SEX_T", name: "Total" },
            { id: "SEX_M", name: "Male" },
            { id: "SEX_F", name: "Female" },
          ],
        },
      ],
    },
  };

  function stubComCodelist() {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        // Como em produção (`?references=datastructure`): a codelist é um pedido à parte.
        if (url.includes("/dataflow/")) return new Response(JSON.stringify(structureMessage()), { status: 200 });
        if (url.includes("/codelist/ILO/CL_SEX/")) return new Response(JSON.stringify(clSex), { status: 200 });
        if (url.includes("/codelist/")) return new Response("not found", { status: 404 });
        if (url.includes("/data/")) return new Response(JSON.stringify(vazio), { status: 200 });
        throw new Error(`fetch inesperado: ${url}`);
      }),
    );
  }

  /** KV de mentira. */
  function envComKv(): Env {
    const m = new Map<string, string>();
    return {
      SDMX_CACHE: {
        get: async (k: string) => (m.has(k) ? JSON.parse(m.get(k)!) : null),
        put: async (k: string, v: string) => void m.set(k, v),
      },
    } as unknown as Env;
  }

  it("SEX \"T\": a dica diz que o código não existe e sugere SEX_T", async () => {
    stubComCodelist();
    const r = (await getDataHandler(envComKv())({
      dataflow: "DF_UNE_DEAP_SEX_AGE_RT",
      filters: { REF_AREA: "BRA", SEX: "T" },
    })) as { structuredContent: Record<string, unknown> };
    expect(r.structuredContent.rows_count).toBe(0);
    const hint = String(r.structuredContent.hint);
    expect(hint).toContain('SEX code "T" does not exist in CL_SEX');
    expect(hint).toContain("SEX_T");
  });

  it("códigos válidos sem dado: a dica genérica de sempre", async () => {
    stubComCodelist();
    const r = (await getDataHandler(envComKv())({
      dataflow: "DF_UNE_DEAP_SEX_AGE_RT",
      filters: { REF_AREA: "BRA", SEX: "SEX_F" },
    })) as { structuredContent: Record<string, unknown> };
    expect(String(r.structuredContent.hint)).toMatch(/^No observations for this selection/);
  });
});

describe("paginação e ordem estável (sonda 02/12/2026: 504 linhas sem corte)", () => {
  function muitas(n: number) {
    const m = dataMessage();
    const anos = Array.from({ length: n }, (_, i) => ({ id: String(2100 - i) })); // de propósito fora de ordem
    m.data.structure.dimensions.observation = [{ id: "TIME_PERIOD", values: anos }];
    const obs: Record<string, number[]> = {};
    anos.forEach((_, i) => (obs[String(i)] = [i]));
    (m.data as { dataSets: unknown }).dataSets = [{ series: { "0:0": { observations: obs } } }];
    return m;
  }

  it("corta no padrão (50), diz o total e o próximo offset, e ordena o período crescente", async () => {
    stubFetch(200, muitas(130));
    const r = (await getDataHandler(ENV)({
      dataflow: "DF_UNE_DEAP_SEX_AGE_RT",
      filters: { REF_AREA: "BRA" },
    })) as { structuredContent: Record<string, unknown> };
    const sc = r.structuredContent;
    expect(sc).toMatchObject({ total_rows: 130, rows_count: 50, offset: 0, has_more: true, next_offset: 50 });
    const anos = (sc.rows as Array<{ TIME_PERIOD: string }>).map((x) => x.TIME_PERIOD);
    expect(anos[0]).toBe("1971");
    expect([...anos].sort()).toEqual(anos);
    expect(String(sc.hint)).toContain("Showing 50 of 130");
  });

  it("a última página fecha sem next_offset e sem dica", async () => {
    stubFetch(200, muitas(130));
    const r = (await getDataHandler(ENV)({
      dataflow: "DF_UNE_DEAP_SEX_AGE_RT",
      filters: { REF_AREA: "BRA" },
      offset: 100,
      limit: 75,
    })) as { structuredContent: Record<string, unknown> };
    const sc = r.structuredContent;
    expect(sc).toMatchObject({ total_rows: 130, rows_count: 30, offset: 100, has_more: false });
    expect(sc).not.toHaveProperty("next_offset");
    expect(sc).not.toHaveProperty("hint");
    expect((sc.rows as Array<{ TIME_PERIOD: string }>).at(-1)!.TIME_PERIOD).toBe("2100");
  });

  it("offset além do fim: dica explícita, não lista vazia muda", async () => {
    stubFetch(200, muitas(10));
    const r = (await getDataHandler(ENV)({
      dataflow: "DF_UNE_DEAP_SEX_AGE_RT",
      filters: { REF_AREA: "BRA" },
      offset: 50,
    })) as { structuredContent: Record<string, unknown> };
    expect(String(r.structuredContent.hint)).toContain("offset 50 is past the last of 10");
  });
});

describe("área inexistente (sonda das quatro camadas, 02/12/2026: \"XYZ\" → HTTP 500 ORA-00936 da OIT)", () => {
  const clArea = {
    id: "CL_AREA",
    agencyID: "ILO",
    version: "1.0",
    name: "Area",
    codes: [
      { id: "BRA", name: "Brazil" },
      { id: "ARG", name: "Argentina" },
    ],
  };
  /** Pedidos de codelist da última simulação. */
  const codelists: string[] = [];
  const ORA = "ORA-00936: missing expression\nhttps://docs.oracle.com/error-help/db/ora-00936/";

  /** Estrutura sem codelists e CL_AREA à parte, como em produção; dados: `dataStatus`/`dataBody`. */
  function stub(dataStatus: number, dataBody: string, codelist: unknown = clArea) {
    const dados: string[] = [];
    codelists.length = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/dataflow/")) return new Response(JSON.stringify(structureMessage()), { status: 200 });
        if (url.includes("/codelist/")) {
          codelists.push(url);
          if (!codelist) return new Response("not found", { status: 404 });
          return new Response(JSON.stringify({ data: { codelists: [codelist] } }), { status: 200 });
        }
        if (url.includes("/data/")) {
          dados.push(url);
          return new Response(dataBody, { status: dataStatus });
        }
        throw new Error(`fetch inesperado: ${url}`);
      }),
    );
    return dados;
  }

  function envComKv(): Env {
    const m = new Map<string, string>();
    return {
      SDMX_CACHE: {
        get: async (k: string) => (m.has(k) ? JSON.parse(m.get(k)!) : null),
        put: async (k: string, v: string) => void m.set(k, v),
      },
    } as unknown as Env;
  }

  const texto = (r: unknown) => JSON.stringify(r);

  it("nenhuma área existe (\"Brazil\"): erro que nomeia o código e sugere BRA; com a codelist no cache, sem ir à OIT", async () => {
    const dados = stub(500, ORA);
    const handler = getDataHandler(envComKv());
    const pedido = { dataflow: "DF_UNE_DEAP_SEX_AGE_RT", filters: { REF_AREA: "Brazil" } };
    const frase = 'REF_AREA code \\"Brazil\\" does not exist in CL_AREA (similar: BRA)';

    // Cache frio: a OIT recusa uma vez (sem repetir) e a codelist é buscada para explicar.
    const frio = await handler(pedido);
    expect((frio as { isError?: boolean }).isError).toBe(true);
    expect(texto(frio)).toContain(frase);
    expect(texto(frio)).not.toContain("retrying later may succeed");
    expect(dados).toHaveLength(1);

    // Cache quente: a recusa vem antes da ida.
    const quente = await handler(pedido);
    expect(texto(quente)).toContain(frase);
    expect(dados).toHaveLength(1);
    expect(codelists).toHaveLength(1);
  });

  it("consulta válida com cache frio: só estrutura e dados, nenhum pedido de codelist", async () => {
    stub(200, JSON.stringify(dataMessage()));
    const r = await getDataHandler(envComKv())({ dataflow: "DF_UNE_DEAP_SEX_AGE_RT", filters: { REF_AREA: "BRA" } });
    expect((r as { isError?: boolean }).isError).toBeUndefined();
    expect(codelists).toEqual([]);
  });

  it("codelist vazia não prova nada: nenhum código é dito inexistente, e BRA segue valendo", async () => {
    stub(200, JSON.stringify(dataMessage()), { ...clArea, codes: [] });
    const handler = getDataHandler(envComKv());
    const pedir = async (areas: string[]) =>
      (await handler({ dataflow: "DF_UNE_DEAP_SEX_AGE_RT", filters: { REF_AREA: areas } })) as {
        isError?: boolean;
        structuredContent: Record<string, unknown>;
      };
    expect((await pedir(["BRA", "XYZ"])).structuredContent.hint).toBeUndefined(); // põe a vazia no cache
    const r = await pedir(["BRA"]);
    expect(r.isError).toBeUndefined();
    expect(r.structuredContent.rows_count).toBe(2);
  });

  it("uma área existe e outra não (BRA+XYZ): os dados vêm e o código inexistente é avisado", async () => {
    stub(200, JSON.stringify(dataMessage()));
    const r = (await getDataHandler(envComKv())({
      dataflow: "DF_UNE_DEAP_SEX_AGE_RT",
      filters: { REF_AREA: ["BRA", "XYZ"] },
    })) as { structuredContent: Record<string, unknown> };
    expect(r.structuredContent.rows_count).toBe(2);
    expect(String(r.structuredContent.hint)).toContain('REF_AREA code "XYZ" does not exist in CL_AREA');
    const notices = (r.structuredContent.provenance as { notices?: string[] }).notices ?? [];
    expect(notices.some((n) => n.includes('"XYZ" does not exist'))).toBe(true);
  });

  it("área válida sem linha (ARG pedida, só BRA veio): nada de aviso de código inexistente", async () => {
    stub(200, JSON.stringify(dataMessage()));
    const r = (await getDataHandler(envComKv())({
      dataflow: "DF_UNE_DEAP_SEX_AGE_RT",
      filters: { REF_AREA: ["BRA", "ARG"] },
    })) as { structuredContent: Record<string, unknown> };
    expect(r.structuredContent.hint).toBeUndefined();
  });

  it("codelist indisponível: o 500 ORA-00936 NÃO é repetido e vira erro de código, não de queda", async () => {
    const dados = stub(500, ORA, null);
    const r = await getDataHandler(ENV)({ dataflow: "DF_UNE_DEAP_SEX_AGE_RT", filters: { REF_AREA: "XYZ" } });
    expect((r as { isError?: boolean }).isError).toBe(true);
    expect(texto(r)).toContain("ORA-00936");
    expect(texto(r)).toContain("not an outage");
    expect(texto(r)).not.toContain("retrying later may succeed");
    expect(dados).toHaveLength(1);
  });
});
