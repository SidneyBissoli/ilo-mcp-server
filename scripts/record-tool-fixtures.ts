/**
 * Grava, para cada caso de `tests/support/tool-cases.ts`, as respostas REAIS da API SDMX da OIT àquela
 * chamada em `tests/fixtures/tools/<id>.json` (`.json.gz` acima de 64 KB) — a camada de reprodução
 * (`tests/tools/tool-replay.test.ts`) as devolve.
 *
 *   npm run fixtures:record                          # todos os casos
 *   npm run fixtures:record -- data-pagina metadata  # os casos cujo id contém um dos termos
 *
 * Um caso só é gravado quando o PRÓPRIO check passa na resposta ao vivo: gravação que fixa resposta
 * errada faria da reprodução uma guarda do defeito. Gravação nunca se escreve à mão — fixture escrita
 * a partir das suposições do parser confirma o parser.
 */

import { existsSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { escreverGravacao, gravarFetch } from "@sbissoli/mcp-tool-tests";
import { chamarTool, fecharCliente } from "../tests/support/chamar-tool.js";
import { TOOL_CASES } from "../tests/support/tool-cases.js";

export const DIR_GRAVACOES = join(process.cwd(), "tests", "fixtures", "tools");

const filtros = process.argv.slice(2);
mkdirSync(DIR_GRAVACOES, { recursive: true });

let escritos = 0;
let falhos = 0;
for (const c of TOOL_CASES) {
  if (filtros.length > 0 && !filtros.some((f) => c.id.includes(f))) continue;
  const gravadoEm = new Date().toISOString();
  const g = gravarFetch();
  let erro: string | undefined;
  try {
    const r = await chamarTool(c.tool, c.args);
    c.check(r.estruturado, r.texto);
  } catch (e) {
    erro = (e as Error).message;
  } finally {
    g.parar();
  }
  if (erro !== undefined) {
    falhos++;
    console.log(`FALHA ${c.id} — não gravado: ${erro.slice(0, 300)}`);
    continue;
  }
  const base = join(DIR_GRAVACOES, c.id);
  for (const ext of [".json", ".json.gz"]) if (existsSync(base + ext)) rmSync(base + ext);
  const arquivo = escreverGravacao(base, { caso: c.id, tool: c.tool, args: c.args, gravadoEm, interacoes: g.interacoes });
  escritos++;
  console.log(`ok    ${c.id} (${g.interacoes.length} ida(s) → ${arquivo.slice(DIR_GRAVACOES.length + 1)})`);
}
await fecharCliente();
console.log(`\n${escritos} gravado(s), ${falhos} falho(s)`);
// O servidor stdio segura o laço de eventos: sem o exit o processo não termina.
process.exit(falhos > 0 ? 1 : 0);
