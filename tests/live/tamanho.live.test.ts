/**
 * Portões de TAMANHO e de TETO, ao vivo (padrão do portfólio desde 30/11/2026, `@sbissoli/mcp-tool-tests`):
 * o pior caso plausível de cada tool cabe no que o cliente recebe (`LIMITE_RESPOSTA_CARACTERES`, ~80 mil
 * caracteres — acima disso o modelo não recebe a resposta e nem sabe quantos itens havia), e o mesmo caso
 * pedido com o `limit` MÁXIMO que a tool anuncia no `tools/list` também cabe — o modelo pede o máximo
 * quando quer "todos". Derivado do schema: tool nova com `limit` entra sozinha, e teto subido sem medir
 * reprova na semana. Sem gravação: o tamanho é da fonte, que cresce (a OIT acrescenta notas e anos).
 *
 * Medido em 02/12/2026 (laptop): `ilo_get_data` com 75 linhas sem filtro de sexo/idade = 66 mil
 * caracteres (o teto de 75 foi escolhido em 1.8.0 por isso, ~890 por linha); `ilo_search_indicators`
 * com 100 = 15 mil; `ilo_list_dimension_values` de REF_AREA com 500 = 22 mil.
 */

import assert from "node:assert/strict";
import { afterAll, describe } from "vitest";
import { suiteAoVivo } from "@sbissoli/mcp-live-source/vitest";
import { LIMITE_RESPOSTA_CARACTERES, argsDoTeto } from "@sbissoli/mcp-tool-tests";
import { CASOS_AMPLOS } from "../support/casos-amplos.js";
import { chamarTool, fecharCliente, limitesDasTools } from "../support/chamar-tool.js";

const LIVE = process.env.INTEGRATION_TESTS === "1" || process.env.INTEGRATION_TESTS === "true";
const { aoVivo } = suiteAoVivo();

// Lido do `tools/list` antes de registrar os testes (sem rede: o servidor responde em memória).
const LIMITES = await limitesDasTools();

const CASO = { tentativas: 1, timeout: 160_000 } as const;

afterAll(async () => {
  await fecharCliente();
});

describe.skipIf(!LIVE)("Portões de tamanho e de teto — o pior caso de cada tool cabe no cliente", () => {
  for (const c of CASOS_AMPLOS) {
    aoVivo(
      `${c.tool} ${JSON.stringify(c.args)}`,
      async () => {
        const r = await chamarTool(c.tool, c.args);
        assert.ok(r.texto.length < LIMITE_RESPOSTA_CARACTERES, `${r.texto.length} caracteres`);
      },
      { endpoint: `tamanho:${c.tool}`, ...CASO },
    );
    const limite = LIMITES.get(c.tool);
    if (!limite) continue;
    const args = argsDoTeto(c, limite, "limit");
    aoVivo(
      `teto ${c.tool} limit=${limite.maximo}`,
      async () => {
        const r = await chamarTool(c.tool, args);
        assert.ok(r.texto.length < LIMITE_RESPOSTA_CARACTERES, `${r.texto.length} caracteres com limit=${limite.maximo}`);
      },
      { endpoint: `teto:${c.tool}`, ...CASO },
    );
  }
});
