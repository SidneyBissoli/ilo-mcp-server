/**
 * Cliente SDMX REST do ILOSTAT com cache KV.
 *
 * Regras vinculantes (spike, Sessão 04):
 *  - JSON é negociado SÓ via header `Accept` — `?format=` é ignorado pelo
 *    endpoint e devolve SDMX-ML (XML);
 *  - codelists são cacheadas POR CODELIST (CL_MEASURE/CL_AREA compartilhadas
 *    entre dataflows — ~90% de economia de KV);
 *  - `retrieved_at` de tudo que é servido de cache é o instante REAL do fetch
 *    original (é a data de extração juridicamente relevante), preservado junto
 *    ao valor cacheado.
 */

import { currentCall } from "@sbissoli/mcp-upstream/als";
import { ILOSTAT_LIMITS } from "../config.js";
import type { Env } from "../types.js";
import { AreaRejectedError, IlostatUserError } from "./key.js";
import { parseSdmxData, type ParsedSdmxData } from "./parser.js";
import {
  IlostatUpstreamError,
  oracleSemArea,
  translateUpstreamError,
  upstreamCall,
  upstreamBody,
  upstreamNotFound,
  upstreamStatus,
  USER_AGENT,
} from "./upstream.js";
import {
  cleanCodelist,
  parseCodelistMessage,
  parseStructureMessage,
  type Codelist,
  type CodelistRef,
  type DataflowStructure,
} from "./structure.js";

export const SDMX_BASE = "https://sdmx.ilo.org/rest";
export const ILOSTAT_AGENCY = "ILO";
const STRUCTURE_JSON = "application/vnd.sdmx.structure+json";
const DATA_JSON = "application/vnd.sdmx.data+json";

/** A classe vive em `upstream.ts` (ao lado da política de rede); reexportada para quem sempre a importou daqui. */
export { IlostatUpstreamError };

/** ISO-8601 sem milissegundos (formato canônico do contrato de proveniência). */
export function nowIso(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
}

interface Cached<T> {
  retrievedAt: string;
  value: T;
}

async function kvGet<T>(env: Env, key: string): Promise<Cached<T> | null> {
  if (!env.SDMX_CACHE) return null;
  return await env.SDMX_CACHE.get<Cached<T>>(key, "json");
}

function kvPut(env: Env, key: string, cached: Cached<unknown>, ttlSeconds: number): Promise<void> {
  if (!env.SDMX_CACHE) return Promise.resolve();
  return env.SDMX_CACHE.put(key, JSON.stringify(cached), { expirationTtl: ttlSeconds });
}

/**
 * Headers de toda chamada upstream (`User-Agent` vive em `upstream.ts`, junto
 * da política de rede). `Accept-Language` explícito é obrigatório:
 * o gateway da OIT responde HTTP 500 ("languageTag1") quando recebe o
 * `Accept-Language: *` que o fetch do Node (undici) envia por padrão — foi isso,
 * e não o User-Agent, que fazia o Node parecer rejeitado (verificado 18/08/2026).
 * O workerd não envia o header, por isso o Worker nunca viu o problema.
 */
export function upstreamHeaders(accept: string): Record<string, string> {
  return { Accept: accept, "Accept-Language": "en", "User-Agent": USER_AGENT };
}

/**
 * Uma ida lendo JSON, pelo coletor da chamada (timeout, retry, contagem —
 * `upstream.ts`). Status de erro final vira `IlostatUpstreamError` com o
 * trecho do corpo, como sempre; timeout e rede também (status 0), em vez do
 * `TypeError` cru do fetch.
 */
async function fetchJson(url: string, accept: string, context: string): Promise<unknown> {
  try {
    return await upstreamCall().json(url, { headers: upstreamHeaders(accept) });
  } catch (e) {
    throw translateUpstreamError(e, context);
  }
}

export interface StructureWithOrigin {
  structure: DataflowStructure;
  retrievedAt: string;
  servedFromCache: boolean;
}

const structureKvKey = (dataflowId: string) => `structure:${ILOSTAT_AGENCY}:${dataflowId}`;
const codelistKvKey = (ref: CodelistRef) => `codelist:${ref.agency}:${ref.id}:${ref.version}`;

/**
 * URL canônica da estrutura de um dataflow (vai no bloco de proveniência).
 * `references=datastructure` traz o dataflow e o DSD, que é tudo o que
 * `parseStructureMessage` lê: ~11 KB, contra ~490 KB de `references=all`, que
 * embute todas as codelists. Medido em 15/12/2026 em 5 dataflows de famílias
 * diferentes: estrutura idêntica pelos dois caminhos.
 */
export function structureUrl(dataflowId: string): string {
  return `${SDMX_BASE}/dataflow/${ILOSTAT_AGENCY}/${encodeURIComponent(dataflowId)}/latest?references=datastructure`;
}

/** URL canônica de uma codelist (vai no bloco de proveniência). */
export function codelistUrl(ref: CodelistRef): string {
  return `${SDMX_BASE}/codelist/${ref.agency}/${encodeURIComponent(ref.id)}/${encodeURIComponent(ref.version)}`;
}

/**
 * Estrutura compacta do dataflow (KV, TTL 24 h). As codelists NÃO vêm junto:
 * cada uma é buscada quando alguém precisa dela (`getCodelist`). Até 15/12/2026
 * o miss baixava todas e conferia/gravava uma a uma no KV antes de responder —
 * 4 a 14 s na primeira consulta de cada dataflow, medido em produção.
 */
export async function getDataflowStructure(env: Env, dataflowId: string): Promise<StructureWithOrigin> {
  const url = structureUrl(dataflowId);
  const hit = await kvGet<DataflowStructure>(env, structureKvKey(dataflowId));
  if (hit) {
    // O coletor só via as idas à rede; o acerto entra com o instante original
    // (não conta em `retrieval`, que é só ida à origem).
    currentCall()?.recordCache(url, hit.retrievedAt);
    return { structure: hit.value, retrievedAt: hit.retrievedAt, servedFromCache: true };
  }

  let msg: unknown;
  try {
    msg = await fetchJson(url, STRUCTURE_JSON, `structure of ${dataflowId}`);
  } catch (e) {
    if (e instanceof IlostatUpstreamError && e.status === 404) {
      throw new IlostatUserError(
        `Dataflow "${dataflowId}" not found at ILOSTAT. Use ilo_search_indicators to find valid dataflow ids.`,
        // A OIT respondeu 404: ausência respondida, não argumento malformado.
        "nao_encontrado",
      );
    }
    throw e;
  }
  const retrievedAt = nowIso();
  const { structure } = parseStructureMessage(msg);

  await kvPut(env, structureKvKey(dataflowId), { retrievedAt, value: structure }, ILOSTAT_LIMITS.structureTtlSeconds);
  return { structure, retrievedAt, servedFromCache: false };
}

export interface CodelistWithOrigin {
  codelist: Codelist;
  retrievedAt: string;
  servedFromCache: boolean;
}

/**
 * Codelist SÓ do cache, sem ir à origem — para CONFERIR códigos antes da ida em
 * `ilo_get_data`: consulta válida não paga pela conferência. Não registra a
 * leitura: a codelist pode ter 7 dias e não é fonte da resposta — registrá-la
 * envelheceria o `retrieved_at` dos dados.
 */
export async function cachedCodelist(env: Env, ref: CodelistRef): Promise<Codelist | null> {
  const v = (await kvGet<Codelist>(env, codelistKvKey(ref)))?.value;
  return v ? cleanCodelist(v) : null;
}

/**
 * Codelist para EXPLICAR um resultado que já saiu estranho (área recusada, código
 * sem linha, resposta vazia): do cache ou, na falta, da origem. A explicação é
 * acessória: se a busca falhar, devolve null e quem chama segue com a dica genérica.
 */
export async function codelistToExplain(env: Env, ref: CodelistRef): Promise<Codelist | null> {
  try {
    return (await cachedCodelist(env, ref)) ?? (await getCodelist(env, ref)).codelist;
  } catch {
    return null;
  }
}

/** Codelist por referência (KV, TTL 7 dias; compartilhada entre dataflows). */
export async function getCodelist(env: Env, ref: CodelistRef): Promise<CodelistWithOrigin> {
  const url = codelistUrl(ref);
  const hit = await kvGet<Codelist>(env, codelistKvKey(ref));
  if (hit) {
    currentCall()?.recordCache(url, hit.retrievedAt);
    // Gravada antes de 02/12/2026 pode trazer o apóstrofo de planilha (TTL 7 dias).
    return { codelist: cleanCodelist(hit.value), retrievedAt: hit.retrievedAt, servedFromCache: true };
  }

  const msg = await fetchJson(url, STRUCTURE_JSON, `codelist ${ref.id}`);
  const retrievedAt = nowIso();
  const codelist = parseCodelistMessage(msg)[0];
  if (!codelist) throw new Error(`codelist ${ref.id}: resposta sem codelist`);

  await kvPut(env, codelistKvKey(ref), { retrievedAt, value: codelist }, ILOSTAT_LIMITS.codelistTtlSeconds);
  return { codelist, retrievedAt, servedFromCache: false };
}

export interface DataQueryParams {
  startPeriod?: string | undefined;
  endPeriod?: string | undefined;
  lastNObservations?: number | undefined;
}

export interface DataWithOrigin {
  parsed: ParsedSdmxData;
  retrievedAt: string;
  /** URL REST canônica que reproduz a consulta (vai no bloco de proveniência). */
  sourceUrl: string;
}

/** URL canônica de dados — sempre com recorte; consulta irrestrita nunca é emitida. */
export function dataUrl(structure: DataflowStructure, key: string, params: DataQueryParams): string {
  const qs = new URLSearchParams();
  if (params.startPeriod) qs.set("startPeriod", params.startPeriod);
  if (params.endPeriod) qs.set("endPeriod", params.endPeriod);
  if (params.lastNObservations !== undefined) qs.set("lastNObservations", String(params.lastNObservations));
  const q = qs.toString();
  return (
    `${SDMX_BASE}/data/${structure.agency},${structure.id},${structure.version}/${key}` + (q ? `?${q}` : "")
  );
}

/** Dados nunca são cacheados no MVP: toda chamada é um fetch real ao upstream. */
export async function fetchData(
  structure: DataflowStructure,
  key: string,
  params: DataQueryParams,
): Promise<DataWithOrigin> {
  const url = dataUrl(structure, key, params);
  let msg: unknown;
  try {
    msg = await upstreamCall().json(url, { headers: upstreamHeaders(DATA_JSON) });
  } catch (e) {
    if (upstreamNotFound(e)) {
      // SDMX REST: 404 NoResultsFound — recorte válido, mas sem observações.
      // Conta como ida (retrieval.requests 1), não como anomalia: a origem respondeu.
      return {
        parsed: { rows: [], dimensionIds: structure.dimensions.map((d) => d.id), name: structure.name },
        retrievedAt: nowIso(),
        sourceUrl: url,
      };
    }
    if (upstreamStatus(e) === 504) {
      // Determinístico ("consulta grande demais"): `retryUpstream` não o repete.
      throw new IlostatUserError(
        "The ILO gateway timed out (HTTP 504) — the query is too broad. Narrow it: fewer areas " +
          "(maximum 30 per call), a shorter period (start_period/end_period), or filter more dimensions.",
      );
    }
    if (oracleSemArea(upstreamStatus(e), upstreamBody(e))) {
      // `ilo_get_data` já recusa área inexistente antes da ida quando a codelist está no cache
      // (`rejectUnknownAreas`); fora dele, a recusa da OIT chega aqui e quem chama a explica.
      throw new AreaRejectedError(
        "The ILO database rejected the area selection (HTTP 500, ORA-00936). At ILOSTAT this is what an " +
          'area code that does not exist produces (e.g. "Brazil" or "bra" instead of "BRA") — not an outage, ' +
          "retrying will not help. Resolve REF_AREA codes with ilo_list_dimension_values (dimension REF_AREA, " +
          "use its search).",
      );
    }
    throw translateUpstreamError(e, `data ${structure.id}/${key}`);
  }
  const retrievedAt = nowIso();
  const parsed = parseSdmxData(msg);
  return { parsed, retrievedAt, sourceUrl: url };
}
