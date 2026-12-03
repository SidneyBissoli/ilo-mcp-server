/**
 * O cliente MCP de teste sobre o `buildServer` REAL, no canal stdio (sem bindings da Cloudflare, como
 * o `src/cli.ts`), pelo `@sbissoli/mcp-tool-tests/cliente`: `tools/list` antes de `tools/call`, JSON no
 * fio. Base comum das camadas ao vivo, de reprodução e da guarda de cobertura (plano das quatro
 * camadas, aqui desde 02/12/2026).
 *
 * Antes de CADA chamada os caches em memória são trocados por novos (estruturas/codelists SDMX e o
 * catálogo) e o índice Deep Research é esquecido: senão o segundo caso que pede a mesma URL sai da
 * memória, a gravação dele fica vazia e a reprodução passa sem nunca ter ido à "fonte". O servidor lê
 * `env.SDMX_CACHE`/`env.CATALOG_MEMORY` na hora da chamada, então trocar a propriedade basta.
 */

import { criarClienteDeTeste } from "@sbissoli/mcp-tool-tests/cliente";
export type { LimiteDaTool } from "@sbissoli/mcp-tool-tests";
import { localEnv } from "../../src/cli.js";
import { buildServer } from "../../src/server.js";
import { resetIndex } from "../../src/tools/deep-research.js";

const env = localEnv();

const cliente = criarClienteDeTeste({
  criarServidor: () => buildServer(env) as never,
  antesDeCadaChamada: () => {
    Object.assign(env, localEnv());
    resetIndex();
  },
  // O ILO chama o tamanho da página de `limit` e o paginador de `offset` (ilo_search_indicators,
  // ilo_get_data): sem isto o portão de teto lia um mapa vazio e passava sem conferir nada.
  nomesDosParametros: { limite: "limit", paginadores: ["offset"] },
});

export const chamarTool = (nome: string, args: Record<string, unknown>) => cliente.chamarTool(nome, args);
export const nomesDasTools = () => cliente.nomesDasTools();
export const limitesDasTools = () => cliente.limitesDasTools();
export const fecharCliente = () => cliente.fechar();
