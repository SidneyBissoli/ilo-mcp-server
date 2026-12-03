import { afterEach, describe, expect, it, vi } from "vitest";
import { conferirTamanho, refreshCatalog } from "../src/ilostat/catalog-refresh.js";

/** D1 de mentira: registra o batch e responde a contagem atual. */
function fakeDb(atual: number | "sem-tabela") {
  const batches: Array<Array<{ sql: string; args: unknown[] }>> = [];
  const stmt = (sql: string) => ({
    sql,
    args: [] as unknown[],
    bind(...args: unknown[]) {
      return { sql, args };
    },
    async first() {
      if (atual === "sem-tabela") throw new Error("no such table: dataflows");
      return { n: atual };
    },
  });
  const db = {
    prepare: stmt,
    async batch(s: Array<{ sql: string; args: unknown[] }>) {
      batches.push(s);
      return [];
    },
  };
  return { db: db as unknown as D1Database, batches };
}

function catalogo(n: number) {
  return {
    data: {
      dataflows: Array.from({ length: n }, (_, i) => ({
        id: `DF_X_${i}`,
        agencyID: "ILO",
        version: "1.0",
        name: `Name ${i}`,
        annotations: [{ type: "SEARCH_WEIGHT", title: String(i) }],
      })),
    },
  };
}

function stubCatalogo(body: unknown, status = 200) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toBe("https://sdmx.ilo.org/rest/dataflow/ILO?detail=allstubs");
      return new Response(JSON.stringify(body), { status });
    }),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("conferirTamanho", () => {
  it("aceita catálogo que cresce ou encolhe pouco", () => {
    expect(() => conferirTamanho(1220, 1213)).not.toThrow();
    expect(() => conferirTamanho(1100, 1213)).not.toThrow();
  });
  it("recusa catálogo minúsculo ou que encolheu mais de 10%", () => {
    expect(() => conferirTamanho(50, 0)).toThrow(/piso 100/);
    expect(() => conferirTamanho(1000, 1213)).toThrow(/encolheu de 1213 para 1000/);
  });
});

describe("refreshCatalog", () => {
  it("troca tudo numa transação só: limpa, insere cada dataflow, grava os metadados", async () => {
    stubCatalogo(catalogo(150));
    const { db, batches } = fakeDb(140);
    const r = await refreshCatalog(db);
    expect(r).toMatchObject({ antes: 140, depois: 150 });
    expect(batches).toHaveLength(1);
    const sqls = batches[0]!.map((s) => s.sql);
    expect(sqls.indexOf("DELETE FROM dataflows")).toBeLessThan(sqls.findIndex((s) => s.startsWith("INSERT INTO dataflows")));
    const ins = batches[0]!.filter((s) => s.sql.startsWith("INSERT INTO dataflows"));
    expect(ins).toHaveLength(150);
    expect(ins[3]!.args).toEqual(["DF_X_3", "ILO", "1.0", "Name 3", "df_x_3", "name 3", 3]);
    const meta = Object.fromEntries(
      batches[0]!.filter((s) => s.sql.startsWith("INSERT INTO catalog_meta")).map((s) => s.args as [string, string]),
    );
    expect(meta.dataflow_count).toBe("150");
    expect(meta.retrieved_at).toBe(r.retrievedAt);
  });

  it("D1 novo (sem tabela) também se semeia", async () => {
    stubCatalogo(catalogo(120));
    const { db, batches } = fakeDb("sem-tabela");
    await expect(refreshCatalog(db)).resolves.toMatchObject({ antes: 0, depois: 120 });
    expect(batches).toHaveLength(1);
  });

  it("mensagem truncada da OIT: não toca no D1", async () => {
    stubCatalogo(catalogo(30));
    const { db, batches } = fakeDb(1213);
    await expect(refreshCatalog(db)).rejects.toThrow(/suspeito/);
    expect(batches).toHaveLength(0);
  });

  it("ids repetidos na mensagem não derrubam a transação: o primeiro vence", async () => {
    const c = catalogo(120);
    c.data.dataflows.push({ ...c.data.dataflows[0]!, name: "Duplicado" });
    stubCatalogo(c);
    const { db, batches } = fakeDb(0);
    await refreshCatalog(db);
    const ins = batches[0]!.filter((s) => s.sql.startsWith("INSERT INTO dataflows"));
    expect(ins).toHaveLength(120);
    expect(ins[0]!.args[3]).toBe("Name 0");
  });
});
