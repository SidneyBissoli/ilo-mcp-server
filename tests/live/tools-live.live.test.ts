/**
 * Camada 2 das quatro: toda tool, pelo servidor real (o `buildServer` do canal stdio, como um cliente
 * MCP), contra a API SDMX REAL da OIT, com o check de CONTEÚDO do seu caso
 * (`tests/support/tool-cases.ts`). Roda no cron semanal de integração (`integration.yml`) com
 * INTEGRATION_TESTS=1; pulada no `npm test`.
 *
 * Como ler um vermelho: o mesmo caso roda em `tests/tools/tool-replay.test.ts` contra a resposta
 * gravada. Reprodução verde + ao vivo vermelho = a FONTE mudou (regravar com `npm run fixtures:record --
 * <id>` depois de entender a mudança — a OIT revisa valores e reedita as estimativas modeladas);
 * reprodução vermelha = o nosso código.
 *
 * Tool que responde `isError` chega aqui como `Error` comum (não asserção), e o `aoVivo` a lê como a
 * fonte falhando — aviso, não vermelho; os nossos erros são da reprodução. Check que falha é asserção:
 * defeito ou mudança de verdade no dado.
 *
 * Uma tentativa por caso: o servidor já repete por dentro (3 idas em até 70 s por leitura,
 * `UPSTREAM_POLICY`), e um caso lê no máximo duas vezes (estrutura e dados).
 */

import { afterAll, describe } from "vitest";
import { suiteAoVivo } from "@sbissoli/mcp-live-source/vitest";
import { chamarTool, fecharCliente } from "../support/chamar-tool.js";
import { TOOL_CASES } from "../support/tool-cases.js";

const LIVE = process.env.INTEGRATION_TESTS === "1" || process.env.INTEGRATION_TESTS === "true";
const { aoVivo } = suiteAoVivo();

/** Duas leituras de até 70 s (orçamento da política de rede) e folga. */
const CASO_FERRAMENTA = { tentativas: 1, timeout: 160_000 } as const;

afterAll(async () => {
  await fecharCliente();
});

describe.skipIf(!LIVE)("Camada 2 — toda tool, ao vivo, com conteúdo conferido", () => {
  for (const c of TOOL_CASES) {
    aoVivo(
      `${c.tool} — ${c.protege}`,
      async () => {
        const r = await chamarTool(c.tool, c.args);
        c.check(r.estruturado, r.texto);
      },
      { endpoint: c.id, ...CASO_FERRAMENTA },
    );
  }
});
