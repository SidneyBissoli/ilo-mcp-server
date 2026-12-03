/**
 * Renovação do catálogo D1 pelo próprio Worker (cron semanal, `scheduled` em
 * `src/index.ts`).
 *
 * Por que existe (sonda de 02/12/2026): o D1 só mudava quando alguém rodava
 * `scripts/seed-catalog.mjs` à mão, e a última vez fora em 07/08/2026. Em
 * 02/12 a OIT publicava 1.220 dataflows; o catálogo servido tinha 1.213 — os
 * 8 novos (entre eles "Employment by sex, age and generative AI exposure",
 * que `ilo_get_data` lê normalmente) eram invisíveis a `ilo_search_indicators`
 * e a `search`, e o bloco de proveniência dizia, corretamente, "retrieved_at
 * 2026-08-07". Ninguém olhava.
 *
 * Uma ida (`/dataflow/ILO?detail=allstubs`, ~560 KB). Troca o conteúdo numa
 * transação só (`db.batch`): quem consulta no meio vê o catálogo velho inteiro
 * ou o novo inteiro. Guarda contra mensagem truncada ou vazia da OIT: menos de
 * 100 dataflows, ou menos de 90% do que já está no D1, NÃO substitui — o
 * catálogo antigo fica e o cron falha (visível no painel de Cron Triggers).
 */

import { CATALOG_SOURCE_URL } from "./catalog.js";
import { type CatalogRow, catalogRowsFromMessage } from "./catalog-memory.js";
import { nowIso, upstreamHeaders } from "./sdmx.js";
import { translateUpstreamError, upstreamCall } from "./upstream.js";

const STRUCTURE_JSON = "application/vnd.sdmx.structure+json";

/** Piso absoluto: a OIT publica ~1.200; menos de 100 é mensagem quebrada. */
export const MINIMO_ABSOLUTO = 100;
/** Piso relativo ao catálogo atual: sumir mais de 10% de uma vez não é edição normal. */
export const FRACAO_MINIMA = 0.9;

export interface RefreshResult {
  antes: number;
  depois: number;
  retrievedAt: string;
}

/** Recusa (lança) um catálogo novo pequeno demais; devolve nada se serve. */
export function conferirTamanho(novo: number, atual: number): void {
  if (novo < MINIMO_ABSOLUTO) {
    throw new Error(`catálogo da OIT suspeito: ${novo} dataflows (piso ${MINIMO_ABSOLUTO}); D1 mantido`);
  }
  if (atual > 0 && novo < atual * FRACAO_MINIMA) {
    throw new Error(`catálogo da OIT encolheu de ${atual} para ${novo} (> ${Math.round((1 - FRACAO_MINIMA) * 100)}%); D1 mantido`);
  }
}

/** Os comandos da troca, na ordem: esquema, limpeza, linhas, metadados. */
export function comandosDaTroca(db: D1Database, rows: CatalogRow[], retrievedAt: string): D1PreparedStatement[] {
  const ins = db.prepare(
    "INSERT INTO dataflows (id, agency, version, name, id_lc, name_lc, search_weight) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
  );
  const meta = db.prepare("INSERT INTO catalog_meta (key, value) VALUES (?1, ?2)");
  return [
    db.prepare(
      "CREATE TABLE IF NOT EXISTS dataflows (id TEXT PRIMARY KEY, agency TEXT NOT NULL, version TEXT NOT NULL, " +
        "name TEXT NOT NULL, id_lc TEXT NOT NULL, name_lc TEXT NOT NULL, search_weight INTEGER NOT NULL DEFAULT 0)",
    ),
    db.prepare("CREATE TABLE IF NOT EXISTS catalog_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)"),
    db.prepare("DELETE FROM dataflows"),
    db.prepare("DELETE FROM catalog_meta"),
    ...rows.map((r) => ins.bind(r.id, r.agency, r.version, r.name, r.idLc, r.nameLc, r.searchWeight)),
    meta.bind("retrieved_at", retrievedAt),
    meta.bind("source_url", CATALOG_SOURCE_URL),
    meta.bind("dataflow_count", String(rows.length)),
  ];
}

export async function refreshCatalog(db: D1Database): Promise<RefreshResult> {
  let msg: unknown;
  try {
    msg = await upstreamCall().json(CATALOG_SOURCE_URL, { headers: upstreamHeaders(STRUCTURE_JSON) });
  } catch (e) {
    throw translateUpstreamError(e, "dataflow catalogue");
  }
  const retrievedAt = nowIso();
  // Ids repetidos quebrariam a PRIMARY KEY no meio da transação; o primeiro vence.
  const vistos = new Set<string>();
  const rows = catalogRowsFromMessage(msg).filter((r) => !vistos.has(r.id) && vistos.add(r.id));

  const atual = await db
    .prepare("SELECT COUNT(*) AS n FROM dataflows")
    .first<{ n: number }>()
    .then((r) => r?.n ?? 0)
    .catch(() => 0); // tabela ainda não existe (D1 novo)
  conferirTamanho(rows.length, atual);

  await db.batch(comandosDaTroca(db, rows, retrievedAt));
  return { antes: atual, depois: rows.length, retrievedAt };
}
