/**
 * Camada 3 das quatro: todo caso de `tests/support/tool-cases.ts` roda dentro do `npm test`, sem rede,
 * contra a resposta GRAVADA da própria fonte (`tests/fixtures/tools/<id>.json[.gz]`, escrita só por
 * `scripts/record-tool-fixtures.ts`).
 *
 * Vermelho aqui = o NOSSO código mudou o que a tool responde aos mesmos bytes da fonte. A camada ao
 * vivo (`tests/live/tools-live.live.test.ts`) roda os mesmos checks contra a OIT real.
 *
 * A reprodução (`@sbissoli/mcp-tool-tests`) casa método + URL + corpo, falha em pedido sem gravação, e
 * toda ida gravada precisa ser consumida — sobra quer dizer que a tool deixou de perguntar à fonte algo
 * que perguntava (regravar). E os portões: nenhuma resposta passa do que o cliente recebe
 * (`LIMITE_RESPOSTA_CARACTERES`, ~80 mil caracteres), e lista cortada por `limit` traz o total da
 * seleção (`total_matches`, `total_codes`, `total_rows`), senão o modelo lê o tamanho da página como a
 * contagem.
 */

import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { LIMITE_RESPOSTA_CARACTERES, lerGravacao, reproduzirFetch } from "@sbissoli/mcp-tool-tests";
import { chamarTool, fecharCliente, limitesDasTools, type LimiteDaTool } from "../support/chamar-tool.js";
import { TOOL_CASES } from "../support/tool-cases.js";

const DIR = join(process.cwd(), "tests", "fixtures", "tools");

/** O campo do total da seleção, por tool que anuncia `limit`. */
const CAMPO_DO_TOTAL: Record<string, string> = {
  ilo_search_indicators: "total_matches",
  ilo_list_dimension_values: "total_codes",
  ilo_get_data: "total_rows",
};

vi.setConfig({ testTimeout: 30_000 });

let limites = new Map<string, LimiteDaTool>();

beforeAll(async () => {
  limites = await limitesDasTools();
});

afterAll(async () => {
  await fecharCliente();
});

describe("Camada 3 — toda tool reproduzida contra a resposta gravada da fonte", () => {
  it("toda tool com `limit` tem o campo do total mapeado aqui", () => {
    expect([...limites.keys()].sort()).toEqual(Object.keys(CAMPO_DO_TOTAL).sort());
  });

  for (const c of TOOL_CASES) {
    it(`${c.tool} — ${c.protege}`, async () => {
      const g = lerGravacao(join(DIR, c.id));
      expect(g, `sem gravação — npm run fixtures:record -- ${c.id}`).toBeDefined();
      expect(g!.args, "os args do caso mudaram desde a gravação — regravar").toEqual(c.args);

      const r = reproduzirFetch(g!.interacoes);
      try {
        const res = await chamarTool(c.tool, c.args);
        c.check(res.estruturado, res.texto);
        expect(res.texto.length, "resposta maior do que o cliente recebe — pagine, filtre ou pode").toBeLessThan(
          LIMITE_RESPOSTA_CARACTERES,
        );
        const campo = CAMPO_DO_TOTAL[c.tool];
        if (campo) expect(typeof res.estruturado?.[campo], `lista cortada por limit sem ${campo}`).toBe("number");
      } finally {
        r.parar();
      }
      expect(r.naoGravados, "pedidos sem gravação — a tool pergunta outra coisa à fonte; regravar").toEqual([]);
      expect(r.pendentes(), "idas gravadas que a tool não faz mais — regravar").toEqual([]);
    });
  }
});
