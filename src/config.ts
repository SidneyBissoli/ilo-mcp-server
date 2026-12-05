/**
 * Identidade e tunáveis do servidor — o arquivo central que uma instância nova edita
 * (junto com wrangler.jsonc e package.json). Os demais módulos leem daqui.
 *
 * Idioma do servidor: inglês (persona-alvo internacional — economistas do
 * desenvolvimento, pesquisadores de trabalho, jornalistas de dados; dados e
 * metadados da OIT são publicados em inglês). Fuso: UTC.
 */

import type { ProvenanceContextOptions } from "@sbissoli/mcp-provenance";

export const SERVER_CONFIG = {
  /** Nome curto do servidor (handshake MCP, /status, landing). */
  name: "ilo-mcp-server",
  /** Versão do servidor — manter em sincronia com package.json. */
  version: "2.1.0",
  /** Título de exibição (clientes MCP mostram ao usuário). */
  title: "ILO Labour Statistics (ILOSTAT)",
  /**
   * Site do servidor. Declarado em TRÊS lugares que não podem discordar —
   * `server.json` (o que o registry publica), `package.json` (homepage) e
   * `serverInfo.websiteUrl` do handshake. Era o mesmo par desalinhado dos
   * ícones: o manifesto declarava, o handshake calava.
   * Preso por tests/serverinfo-sync.test.ts.
   */
  websiteUrl: "https://ilo.sidneybissoli.com",
  /** Uma frase: o que o servidor serve e de qual fonte. */
  description:
    "MCP server for ILOSTAT, the International Labour Organization's statistical database: " +
    "search 1,200+ indicator dataflows and retrieve labour market statistics — unemployment, " +
    "employment, earnings (wages), working time, informality — by country, year, sex and age. " +
    "Every response carries a deterministic provenance and attribution block.",
  /**
   * Contato exibido na landing page. A URL raiz do Worker é o que sysadmins upstream
   * veem no User-Agent — precisa resolver para identificação humana + contato.
   */
  contactName: "Sidney da Silva Pereira Bissoli",
  contactEmail: "sbissoli76@gmail.com",
  /**
   * Chave do IndexNow. É PÚBLICA por desenho: ela prova posse do domínio por
   * estar servida em `/<chave>.txt`, então versionar aqui não é vazamento.
   */
  indexNowKey: "a7951dd3a7d70075e7f777128ba75eab",
  /** Rota do endpoint MCP (Streamable HTTP). */
  mcpRoute: "/mcp",
  /**
   * Instruções do handshake MCP: o que o servidor cobre e quando o cliente NÃO deve
   * usá-lo (critério do diretório Anthropic).
   */
  instructions:
    "Labour statistics from ILOSTAT (International Labour Organization) via the official " +
    "SDMX API: unemployment, employment, earnings (wages), working time, informality and " +
    "related indicators, by country, year and disaggregations such as sex and age. " +
    "ILOSTAT is worded in British statistical English; ilo_search_indicators resolves " +
    "everyday and US wording to it (labor→labour, wages/salary→earnings, " +
    "informality→informal, gender→sex) and reports the translation. Typical flow: " +
    "ilo_search_indicators to find a dataflow, then ilo_get_data with country and period " +
    "filters; use ilo_get_indicator_metadata / ilo_list_dimension_values to discover valid " +
    "filter codes. Resources ilostat://guide (code conventions, limits) and " +
    "ilostat://reference/key-dataflows (verified dataflow ids by topic) save discovery calls; " +
    "prompts ilo_country_labour_profile, ilo_compare_countries and ilo_indicator_trend are " +
    "ready-made workflows. Each observation is read with its FREQ (TIME_PERIOD is a year, quarter or month " +
    "accordingly) and its OBS_STATUS attribute when present (break in series, estimated or provisional " +
    "value); every value is the one in the dataflow release dated in data_vintage (LAST_UPDATE): the ILO " +
    "revises published figures, and modelled estimates (dataflow ids with _2) are re-estimated at each " +
    "release, past years included - this server returns only the current release. search and fetch implement the ChatGPT Deep Research contract over " +
    "the dataflow catalogue. Do not use this server for non-labour statistics (education, " +
    "health, trade) or for data not published by the ILO.",
  /**
   * Hostnames aceitos no header Host. A lista SUBSTITUI os defaults do
   * createMcpHandler (localhost e *.workers.dev) — por isso inclui também o
   * hostname workers.dev e os de dev local, além do domínio próprio.
   */
  extraAllowedHostnames: [
    "ilo.sidneybissoli.com",
    "ilo-mcp-server.sidneybissoli.workers.dev",
    "localhost",
    "127.0.0.1",
  ] as string[],
} as const;

/**
 * Contexto de proveniência do servidor: namespace reverse-DNS próprio, inglês, UTC.
 *
 * `contractVersion` "2.0" desde 04/12/2026 (tempo 2 dela; a lib 0.5.0 e o schema com
 * `retrieval` opcional subiram no tempo 1, a 2.0.0): a resposta leva só proveniência —
 * `retrieval` sai do `concise`, do `detailed` e do rodapé. O servidor continua medindo a
 * obtenção e passando-a ao bloco; a medição vai à telemetria (`src/analytics.ts`,
 * blob11/double4/double5), não ao leitor.
 *
 * Da 1.3 (15/10/2026) segue: o `concise` leva `revision` sempre (`current`, a OIT
 * revisa e só serve a release vigente), `notices` quando há aviso do dado — em
 * `ilo_get_data`, as contagens de OBS_STATUS, UNIT_MEASURE e UNIT_MULT (unidade e
 * escala são parte do número) — e nunca `derived`. Sem aviso, `notices` fica
 * ausente, não vazio. Da 1.2 segue o `field_sources` em `ilo_get_data` e
 * `ilo_list_dimension_values` (juntam duas leituras). Quem mostra a versão ao
 * cliente (resource guide, `/status`) lê `provenance.contractVersion`, nunca um literal.
 */
export const PROVENANCE_OPTIONS: ProvenanceContextOptions = {
  metaNamespace: "com.sidneybissoli.ilostat",
  locale: "en",
  timezone: "utc",
  contractVersion: "2.0",
};

/**
 * Rate limit de entrada por cliente (IP), aplicado às rotas não-públicas.
 * Token bucket em memória por isolate: proteção contra abuso acidental/burst, não um
 * limite global exato (recicla com o isolate; instâncias em POPs distintos não somam).
 */
export const RATE_LIMIT = {
  /** Burst máximo por cliente. */
  clientBurst: 20,
  /** Reposição de tokens por segundo por cliente. */
  clientRefillPerSec: 5,
  /** Teto de buckets rastreados por isolate (evicção FIFO ao estourar). */
  maxClientBuckets: 1000,
} as const;

/** Tunáveis do domínio ILOSTAT (decisões do spike/decisor — ver README). */
export const ILOSTAT_LIMITS = {
  /** Teto de áreas (REF_AREA) por chamada de ilo_get_data — decisão do decisor, 07/08/2026. */
  maxAreasPerCall: 30,
  /** TTL do cache KV de codelists (7 dias — codelists mudam raramente). */
  codelistTtlSeconds: 7 * 24 * 3600,
  /** TTL do cache KV de estrutura de dataflow (24 h — fonte do data_vintage). */
  structureTtlSeconds: 24 * 3600,
} as const;

/**
 * Texto da LANDING PAGE — a única superfície própria do produto, e por isso a
 * única que responde por ele numa busca. Até 2026-08-31 a página tinha oito
 * linhas de corpo, sem `meta description`, sem og:, sem dado estruturado e sem
 * link para o repositório: não havia o que indexar.
 *
 * `lang` segue o PÚBLICO do produto, não a língua do código. O bloco
 * `emOutroIdioma` não é rodapé de cortesia: é seção com resumo e exemplos
 * próprios, porque é texto indexável.
 */
export const LANDING = {
  lang: "en" as "pt-BR" | "en",
  /**
   * `<title>` e `og:title` da landing: o nome do produto (`SERVER_CONFIG.title`,
   * que não muda) mais o que ele entrega, em 50-60 caracteres. O Bing Webmaster
   * acusou título curto no portfólio em 18/11/2026 ("ILO Labour Statistics (ILOSTAT)", 31).
   */
  pageTitle: "ILO Labour Statistics (ILOSTAT) — MCP server for AI",
  resumo:
    "MCP server for ILOSTAT, the International Labour Organization statistical " +
    "database: 1,200+ indicator dataflows, by country, year, sex and age.",
  exemplos: [
    "“What is the unemployment rate in Brazil, latest year, by sex?”",
    "“Compare youth unemployment across the Mercosur countries.”",
    "“Which ILOSTAT dataflows cover informal employment?”",
  ] as readonly string[],
  destaques: [
    "Every response carries a deterministic provenance and attribution block — source, canonical URL, extraction date and licence.",
    "Search the dataflows before pulling data, so you never have to guess an indicator code.",
    "ILO data is CC BY 4.0 and the attribution travels with the numbers, ready to paste into a paper.",
  ] as readonly string[],
  repoUrl: "https://github.com/SidneyBissoli/ilo-mcp-server",
  npmUrl: "https://www.npmjs.com/package/ilo-mcp-server",
  docsUrl: "https://github.com/SidneyBissoli/ilo-mcp-server/blob/main/LEIA-ME.md",
  emOutroIdioma: {
    lang: "pt-BR" as "pt-BR" | "en",
    resumo:
      "Em português: estatísticas do trabalho da OIT (ILOSTAT) para o seu assistente de " +
      "IA — desemprego, ocupação, informalidade e rendimento por país, ano, sexo e " +
      "faixa etária, com procedência e atribuição em toda resposta.",
    exemplos: [
      "“Qual a taxa de desemprego no Brasil no ano mais recente, por sexo?”",
      "“Compare a informalidade entre os países do Mercosul.”",
    ] as readonly string[],
  },
} as const;
