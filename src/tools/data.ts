/**
 * ilo_get_data — a tool central: dados estatísticos de um dataflow, com recorte
 * obrigatório (teto de 30 áreas, decisão do decisor 07/08/2026) e bloco de
 * proveniência com a chave de dimensões da consulta.
 *
 * Consulta típica = 1 chamada REST (a estrutura, fonte do data_vintage, vem do
 * cache KV). Dados nunca são cacheados no MVP.
 */

import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { AreaRejectedError, buildDataKey, IlostatUserError } from "../ilostat/key.js";
import type { ObservationRow } from "../ilostat/parser.js";
import { periodAfterRelease } from "../ilostat/periods.js";
import { ILOSTAT_VALUES_REVISION, ilostatProvenance, provenance } from "../ilostat/provenance.js";
import { cachedCodelist, codelistToExplain, fetchData, getDataflowStructure, structureUrl } from "../ilostat/sdmx.js";
import type { DataflowStructure } from "../ilostat/structure.js";
import type { Env } from "../types.js";
import type { RecordUsage } from "../usage-core.js";
import { withUsage } from "../usage-wrap.js";
import { withToolErrors } from "./errors.js";
import { PROVENANCE_MODE_SCHEMA, provenanceOutputShape } from "./shared.js";

export const GET_DATA = "ilo_get_data";

/** Um código de dimensão ou uma lista deles. */
const CODIGOS_DE_DIMENSAO = z.union([z.string(), z.array(z.string()).min(1)]);

/** Rótulo do período para o dimension_key (a chave SDMX não carrega o período). */
export function timePeriodLabel(
  start: string | undefined,
  end: string | undefined,
  lastN: number | undefined,
): string | null {
  if (start || end) return `${start ?? ""}-${end ?? ""}`;
  if (lastN !== undefined) return `last ${lastN} observation(s)`;
  return null;
}

/**
 * Atributos que viram aviso: OBS_STATUS (o canal de status/disclaimer do SDMX —
 * ex.: "Break in series") e, desde 04/10/2026, a unidade e a escala
 * (UNIT_MEASURE, UNIT_MULT — ex.: "Thousands"). O número da linha só se lê
 * certo com a escala. A escala viaja SEMPRE nas linhas; `notices` resume a da
 * resposta inteira nos dois modos da proveniência (no `concise` desde o contrato
 * 1.3, 15/10/2026) e, por isso, também no rodapé de texto ("Notices from the source").
 * Desde 02/12/2026 também o texto livre (SOURCE, NOTE_*), ver a lista. Atributos
 * técnicos (DECIMALS, UPPER/LOWER_BOUND) ficam só nas linhas.
 */
export const NOTICE_ATTRIBUTES = [
  "OBS_STATUS",
  "UNIT_MEASURE",
  "UNIT_MULT",
  // Texto livre da OIT (desde 02/12/2026): a pesquisa de origem e as notas. No resumo,
  // a troca de pesquisa no meio da série salta aos olhos (dois SOURCE com contagens).
  "SOURCE",
  "NOTE_SOURCE",
  "NOTE_INDICATOR",
  "NOTE_CLASSIF",
] as const;

/** Avisos da origem: valores distintos dos NOTICE_ATTRIBUTES, verbatim + contagem. */
export function noticesFromRows(rows: ObservationRow[]): string[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    for (const attr of NOTICE_ATTRIBUTES) {
      const v = row.attributes?.[attr];
      if (!v) continue;
      const label = v.id ? `${attr} ${v.id}${v.name ? ` (${v.name})` : ""}` : `${attr}: ${v.name ?? "?"}`;
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
  }
  return [...counts.entries()].map(([label, n]) => `${label}: ${n} observation(s)`).sort();
}

/** Aviso das linhas cujo período não tinha terminado na edição do dataflow. */
export function afterReleaseNotice(n: number, dataVintage: string | null): string {
  return (
    `${n} observation(s) are for periods that had not ended at this dataflow's release ` +
    `(data_vintage ${dataVintage}), marked period_after_release: they are not observed values — ` +
    "for ILO modelled estimates (_2 ids) they are current-year estimates or projections."
  );
}

const EMPTY_HINT =
  "No observations for this selection. Check the codes with ilo_list_dimension_values " +
  "and the period with start_period/end_period — some series do not cover all areas or years.";

/**
 * Códigos filtrados que NÃO existem na codelist da dimensão, com sugestões.
 * Sonda de 02/12/2026: `SEX: "T"` (em vez de `SEX_T`) devolvia zero linhas com a
 * dica genérica — o modelo não sabia se o país não tinha dado ou se o código
 * estava errado. Codelist do cache ou, na falta, buscada (`codelistToExplain`);
 * se a busca falhar, dica genérica.
 */
export async function unknownCodes(
  env: Env,
  structure: DataflowStructure,
  filters: Record<string, string | string[]>,
): Promise<string[]> {
  return (await unknownCodeList(env, structure, filters)).map(describeUnknownCode);
}

/** Um código pedido que não está na codelist da dimensão. */
export interface UnknownCode {
  dimension: string;
  code: string;
  codelist: string;
  similar: string[];
}

export function describeUnknownCode(c: UnknownCode): string {
  return (
    `${c.dimension} code "${c.code}" does not exist in ${c.codelist}` +
    (c.similar.length ? ` (similar: ${c.similar.join(", ")})` : "")
  );
}

/**
 * Os códigos de `filters` fora da codelist da dimensão (ver `unknownCodes`).
 * Codelist ausente ou VAZIA não prova nada: sem ela, nenhum código é dito inexistente.
 */
export async function unknownCodeList(
  env: Env,
  structure: DataflowStructure,
  filters: Record<string, string | string[]>,
  load: typeof cachedCodelist = codelistToExplain,
): Promise<UnknownCode[]> {
  const out: UnknownCode[] = [];
  for (const dim of structure.dimensions) {
    const pedidos = [filters[dim.id] ?? []].flat().map((c) => c.trim()).filter(Boolean);
    if (!pedidos.length || !dim.codelist) continue;
    const cl = await load(env, dim.codelist).catch(() => null);
    if (!cl?.codes.length) continue;
    const codes = cl.codes;
    const ids = new Set(codes.map((c) => c.id));
    for (const pedido of pedidos.filter((c) => !ids.has(c))) {
      const p = pedido.toLowerCase();
      const parecidos = codes
        .filter((c) => c.id.toLowerCase().includes(p) || (c.name ?? "").toLowerCase().includes(p))
        .slice(0, 5)
        .map((c) => c.id);
      out.push({ dimension: dim.id, code: pedido, codelist: dim.codelist.id, similar: parecidos });
    }
  }
  return out;
}

const codigosPedidos = (v: string | string[] | undefined): string[] =>
  [...new Set([v ?? []].flat().map((c) => c.trim()).filter(Boolean))];

/**
 * Área inexistente quebra o gateway da OIT. Medido em 02/12/2026 (curl direto, três vezes): um
 * `REF_AREA` que não está em CL_AREA — "XYZ", e também os erros plausíveis de um modelo, "bra" e
 * "Brazil" — volta HTTP 500 com `ORA-00936: missing expression` (o banco da OIT recebe a cláusula de
 * área vazia), sempre; código inexistente nas OUTRAS dimensões volta 404 "No data", que a dica da
 * resposta vazia já explica. A tool repetia o 500 três vezes e dizia ao modelo "falha da OIT, tente
 * mais tarde". Agora, se NENHUMA área pedida existe na codelist do cache, a chamada nem sai;
 * com a codelist fora do cache, a OIT recusa (`AreaRejectedError`) e a mesma conferência roda depois,
 * buscando-a (`asked`). Se alguma existe, a OIT responde só com ela (`BRA+XYZ` = 200 com o
 * Brasil) e o código inexistente é avisado depois, em `absentCodes`.
 */
async function rejectUnknownAreas(
  env: Env,
  structure: DataflowStructure,
  filters: Record<string, string | string[]>,
  asked: boolean,
): Promise<void> {
  const areas = codigosPedidos(filters.REF_AREA);
  if (!areas.length) return;
  const ruins = await unknownCodeList(env, structure, { REF_AREA: areas }, asked ? codelistToExplain : cachedCodelist);
  if (ruins.length < areas.length) return;
  throw new IlostatUserError(
    `No valid area code: ${ruins.map(describeUnknownCode).join("; ")}. Area codes are ILO codes ` +
      `(ISO 3166 alpha-3 for countries, e.g. "BRA"), not names. Resolve them with ilo_list_dimension_values ` +
      `(dimension REF_AREA, use its search). The ILO fails (HTTP 500) on such a selection instead of ` +
      `answering "no data" — not an outage, retrying will not help.`,
  );
}

/**
 * Resposta COM linhas e código pedido sem linha nenhuma: inexistente (fora da codelist) ou só sem dado.
 * Só os inexistentes são avisados — "XYZ não tem dado" seria a leitura errada de um código inválido.
 */
async function absentCodes(
  env: Env,
  structure: DataflowStructure,
  filters: Record<string, string | string[]>,
  rows: ObservationRow[],
): Promise<UnknownCode[]> {
  if (!rows.length) return [];
  const ausentes: Record<string, string[]> = {};
  for (const dim of structure.dimensions) {
    const pedidos = codigosPedidos(filters[dim.id]);
    if (!pedidos.length) continue;
    const vistos = new Set(rows.map((r) => r.dimensions[dim.id]));
    const faltam = pedidos.filter((c) => !vistos.has(c));
    if (faltam.length) ausentes[dim.id] = faltam;
  }
  return Object.keys(ausentes).length ? unknownCodeList(env, structure, ausentes) : [];
}

async function emptyHint(
  env: Env,
  structure: DataflowStructure,
  filters: Record<string, string | string[]>,
): Promise<string> {
  const ruins = await unknownCodes(env, structure, filters);
  return ruins.length
    ? `No observations: ${ruins.join("; ")}. Resolve codes with ilo_list_dimension_values (use its search).`
    : EMPTY_HINT;
}

/**
 * Linhas por página. Medido ao vivo em 02/12/2026 (6 países, sem filtro de sexo/idade = 504
 * observações): ~910 caracteres de texto por linha depois que a pesquisa de origem e as notas da OIT
 * passaram a vir (o texto é o JSON indentado do mcp-provenance) — 100 linhas = 90 mil, acima dos 80 mil
 * que o Claude Code repassa (`LIMITE_RESPOSTA_CARACTERES` do mcp-tool-tests); 75 = ~68 mil. Antes não
 * havia corte nenhum: a mesma consulta devolvia as 504 linhas (~450 mil caracteres).
 */
export const ROWS_DEFAULT = 50;
export const ROWS_MAX = 75;

/**
 * Ordem estável: dimensão a dimensão, na ordem das colunas, e o período por último
 * dentro de cada série. A mensagem SDMX não promete ordem (sonda de 02/12/2026:
 * informalidade do Brasil veio 2016 antes de 2015), e a paginação por `offset`
 * só é honesta se a mesma consulta devolver as linhas na mesma ordem.
 */
export function sortRows(rows: ObservationRow[], dimensionIds: readonly string[]): ObservationRow[] {
  return [...rows].sort((a, b) => {
    for (const d of dimensionIds) {
      const x = a.dimensions[d] ?? "";
      const y = b.dimensions[d] ?? "";
      if (x !== y) return x < y ? -1 : 1;
    }
    return 0;
  });
}

export function getDataHandler(env: Env) {
  return withToolErrors(
    async (args: {
      dataflow: string;
      filters?: Record<string, string | string[]> | undefined;
      start_period?: string | undefined;
      end_period?: string | undefined;
      last_n_observations?: number | undefined;
      limit?: number | undefined;
      offset?: number | undefined;
      provenance_mode?: "concise" | "detailed" | undefined;
    }) => {
      const limit = args.limit ?? ROWS_DEFAULT;
      const offset = args.offset ?? 0;
      const estrutura = await getDataflowStructure(env, args.dataflow);
      const { structure } = estrutura;
      const { key, effectiveFilters } = buildDataKey(structure, args.filters ?? {});
      await rejectUnknownAreas(env, structure, args.filters ?? {}, false);
      const { parsed, retrievedAt, sourceUrl } = await fetchData(structure, key, {
        startPeriod: args.start_period,
        endPeriod: args.end_period,
        lastNObservations: args.last_n_observations,
      }).catch(async (e: unknown) => {
        if (e instanceof AreaRejectedError) await rejectUnknownAreas(env, structure, args.filters ?? {}, true);
        throw e;
      });

      // Período não terminado na edição = não é observação (src/ilostat/periods.ts).
      const timeDim = structure.timeDimension ?? "TIME_PERIOD";
      let afterRelease = 0;
      const ordenadas = sortRows(parsed.rows, parsed.dimensionIds);
      const pagina = ordenadas.slice(offset, offset + limit);
      const rows = pagina.map((r) => {
        const depois = periodAfterRelease(r.dimensions[timeDim], structure.dataVintage);
        if (depois) afterRelease++;
        return {
          ...r.dimensions,
          value: r.value,
          ...(depois ? { period_after_release: true } : {}),
          ...(r.attributes ? { attributes: r.attributes } : {}),
        };
      });
      const notices = noticesFromRows(pagina);
      if (afterRelease > 0) notices.push(afterReleaseNotice(afterRelease, structure.dataVintage));
      const inexistentes = await absentCodes(env, structure, args.filters ?? {}, ordenadas);
      const avisoInexistentes = inexistentes.length
        ? `No rows for codes that do not exist: ${inexistentes.map(describeUnknownCode).join("; ")} — resolve ` +
          "them with ilo_list_dimension_values (use its search)."
        : undefined;
      if (avisoInexistentes) notices.push(avisoInexistentes);

      const data = {
        dataflow: { id: structure.id, version: structure.version, name: structure.name },
        columns: [...parsed.dimensionIds, "value"],
        total_rows: ordenadas.length,
        rows_count: rows.length,
        offset,
        has_more: offset + rows.length < ordenadas.length,
        ...(offset + rows.length < ordenadas.length ? { next_offset: offset + rows.length } : {}),
        rows,
      };
      const dica =
        ordenadas.length === 0
          ? await emptyHint(env, structure, args.filters ?? {})
          : offset + rows.length < ordenadas.length
            ? `Showing ${rows.length} of ${ordenadas.length} observations — page with offset ` +
              `(next_offset), or narrow the selection: filter SEX/AGE and the other dimensions, ` +
              `or shorten the period.`
            : rows.length === 0
              ? `offset ${offset} is past the last of ${ordenadas.length} observations.`
              : undefined;
      const hint = [avisoInexistentes, dica].filter(Boolean).join(" ");
      if (hint) Object.assign(data, { hint });

      const timeLabel = timePeriodLabel(args.start_period, args.end_period, args.last_n_observations);
      const p = ilostatProvenance({
        dataset: { id: structure.id, version: structure.version, name: structure.name },
        dimensionKey: {
          ...effectiveFilters,
          ...(timeLabel && structure.timeDimension ? { [structure.timeDimension]: timeLabel } : {}),
        },
        dataVintage: structure.dataVintage,
        retrievedAt,
        sourceUrl,
        // Duas leituras: a estrutura (KV, até 24 h) dá o dataflow, o data_vintage
        // e a ordem da chave; os dados são buscados agora. A parte dos dados não
        // tem vintage próprio: a OIT pode ter atualizado o dataflow depois de a
        // estrutura entrar no cache, então repetir o da estrutura seria afirmar.
        parts: [
          {
            fields: ["dataflow"],
            sourceUrl: structureUrl(structure.id),
            retrievedAt: estrutura.retrievedAt,
            servedFromCache: estrutura.servedFromCache,
            datasetId: structure.id,
            dataVintage: structure.dataVintage,
          },
          {
            fields: ["columns", "rows_count", "rows"],
            sourceUrl,
            retrievedAt,
            servedFromCache: false,
            datasetId: structure.id,
          },
        ],
        notices,
        revision: ILOSTAT_VALUES_REVISION,
      });
      const r = provenance.result(data, p, { mode: args.provenance_mode ?? "concise" });
      return { ...r, structuredContent: { ...r.structuredContent, ...data } };
    },
  );
}

export function registerDataTools(server: McpServer, env: Env, record: RecordUsage): void {
  server.registerTool(
    GET_DATA,
    {
      title: "Get ILOSTAT data",
      description:
        "Statistical observations from one ILOSTAT dataflow, filtered by dimension codes " +
        "(filters, e.g. {\"REF_AREA\": [\"BRA\",\"ARG\"], \"SEX\": \"SEX_T\"}) and period " +
        "(start_period/end_period, e.g. \"2015\"/\"2024\"). REF_AREA is required, maximum 30 areas " +
        "per call — for broad panels, split areas into batches and/or paginate by period. " +
        `Returns at most ${ROWS_MAX} observations per call (default ${ROWS_DEFAULT}), in a stable order: page with ` +
        "offset (total_rows, has_more, next_offset). " +
        "Unfiltered dimensions return all their categories. Does not aggregate, convert or " +
        "otherwise transform values (raw ILOSTAT data only): read each value with the unit and " +
        "multiplier the ILO states in its row attributes (UNIT_MEASURE, UNIT_MULT — e.g. " +
        "UNIT_MULT 3 = thousands). Read TIME_PERIOD with the FREQ column (annual, quarterly or monthly) and " +
        "OBS_STATUS when present (break in series, estimated or provisional value). Values are the current " +
        "release, dated by data_vintage (the dataflow LAST_UPDATE): the ILO revises published figures and " +
        "re-estimates modelled series (_2 ids) at each release, past years included. A row marked " +
        "period_after_release is for a period that had not ended at that release (a projection, not an " +
        "observation) — so last_n_observations on a modelled series can return a future year. Does not search " +
        "indicators (use ilo_search_indicators).",
      inputSchema: z.object({
        dataflow: z.string().min(1).describe('Dataflow id from ilo_search_indicators (e.g. "DF_UNE_DEAP_SEX_AGE_RT")'),
        // REF_AREA é exigência ESTRUTURAL, e não só de prosa, desde 11/09/2026.
        // A descrição já dizia "REF_AREA is required" nas duas pontas, e mesmo
        // assim a forma de chamada mais frequente era `{dataflow}` sozinho:
        // 57 erros em 99 chamadas em 28 dias, a maioria com essa forma exata.
        // Modelo lê o `required` do esquema, que dizia só `dataflow`. Agora o
        // esquema publica o que a fonte cobra — e a chamada que ele passa a
        // recusar é exatamente a que já falhava 100% das vezes, então nenhuma
        // chamada que funcionava deixa de funcionar.
        filters: z
          .object({
            REF_AREA: CODIGOS_DE_DIMENSAO.describe(
              'Area codes — REQUIRED, at most 30 per call (e.g. ["BRA","ARG"]). ' +
                "Without them the ILO gateway times out (HTTP 504). " +
                "Discover codes with ilo_list_dimension_values (dimension REF_AREA).",
            ),
          })
          .catchall(CODIGOS_DE_DIMENSAO)
          .describe(
            "Dimension id → code or list of codes (from ilo_list_dimension_values). " +
              "REF_AREA is required (up to 30 area codes); any other dimension is optional " +
              "and, left out, returns all of its categories.",
          ),
        start_period: z.string().min(1).optional().describe('First period, e.g. "2015"'),
        end_period: z.string().min(1).optional().describe('Last period, e.g. "2024"'),
        last_n_observations: z
          .number()
          .int()
          .min(1)
          .max(100)
          .optional()
          .describe("Alternative to periods: only the latest N observations per series"),
        limit: z
          .number()
          .int()
          .min(1)
          .max(ROWS_MAX)
          .optional()
          .describe(`Maximum observations returned (default ${ROWS_DEFAULT}, max ${ROWS_MAX}); total_rows says how many the selection has`),
        offset: z
          .number()
          .int()
          .min(0)
          .optional()
          .describe("Observations to skip, for pagination (default 0; next_offset gives the next page)"),
        provenance_mode: PROVENANCE_MODE_SCHEMA,
      }).strict(),
      outputSchema: z.looseObject({
        dataflow: z
          .object({
            id: z.string().describe("Dataflow id"),
            version: z.string().describe("Dataflow version at the ILO"),
            name: z.string().nullable().describe("Dataflow name; null when the ILO gives none"),
          })
          .describe("The dataflow the observations come from"),
        columns: z.array(z.string()).describe("Dimension ids of each row, in SDMX order, followed by value"),
        total_rows: z.number().describe("Observations in the whole selection, before paging"),
        rows_count: z.number().describe("Observations returned in this page"),
        offset: z.number().describe("Observations skipped before this page"),
        has_more: z.boolean().describe("Whether more observations follow this page"),
        next_offset: z.number().optional().describe("offset of the next page, when has_more"),
        rows: z
          .array(z.record(z.string(), z.unknown()))
          .describe(
            "Raw ILOSTAT observations: one code per dimension, value (untransformed; read with UNIT_MULT) " +
              "and, when present, attributes such as OBS_STATUS, UNIT_MEASURE and UNIT_MULT; " +
              "period_after_release: true when the period had not ended at the dataflow release (not an observation)",
          ),
        ...provenanceOutputShape(),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    withUsage(GET_DATA, record, getDataHandler(env)),
  );
}
