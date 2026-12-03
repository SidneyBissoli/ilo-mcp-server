# Estatísticas do Trabalho da OIT (ILOSTAT) — MCP Server

![MCP](https://img.shields.io/badge/MCP-Streamable%20HTTP-1f6feb)
[![CI](https://github.com/SidneyBissoli/ilo-mcp-server/actions/workflows/ci.yml/badge.svg)](https://github.com/SidneyBissoli/ilo-mcp-server/actions/workflows/ci.yml)
[![Version](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Filo.sidneybissoli.com%2Fstatus&query=%24.version&label=version&color=1f6feb)](https://ilo.sidneybissoli.com/status)
[![Tools](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Filo.sidneybissoli.com%2Fstatus&query=%24.tools&label=tools&color=2ea44f)](https://ilo.sidneybissoli.com/status)
[![Resources](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Filo.sidneybissoli.com%2Fstatus&query=%24.resources&label=resources&color=2ea44f)](https://ilo.sidneybissoli.com/status)
[![Prompts](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Filo.sidneybissoli.com%2Fstatus&query=%24.prompts&label=prompts&color=2ea44f)](https://ilo.sidneybissoli.com/status)
[![npm](https://img.shields.io/npm/v/ilo-mcp-server?label=npm&color=cb3837)](https://www.npmjs.com/package/ilo-mcp-server)
[![MCP Registry](https://img.shields.io/badge/MCP%20Registry-listed-blue)](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.SidneyBissoli%2Filo-mcp-server/versions)
[![ilo-mcp-server MCP server](https://glama.ai/mcp/servers/SidneyBissoli/ilo-mcp-server/badges/score.svg)](https://glama.ai/mcp/servers/SidneyBissoli/ilo-mcp-server)
[![smithery badge](https://img.shields.io/badge/Smithery-listed-FF5601)](https://smithery.ai/servers/sidneybissoli/ilo-mcp-server)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow)](LICENSE.md)
[![Status](https://img.shields.io/website?url=https%3A%2F%2Filo.sidneybissoli.com%2Fhealth&up_message=online&down_message=offline&label=status)](https://ilo.sidneybissoli.com/status)

🇺🇸 [Read in English](https://github.com/SidneyBissoli/ilo-mcp-server/blob/main/README.md)

Servidor [MCP](https://modelcontextprotocol.io) **público, hospedado e provenance-first** para as
estatísticas da **Organização Internacional do Trabalho (OIT)** — a base **ILOSTAT** — **sem
instalação, sem conta, sem chave de API**. Aponte seu cliente MCP para o endpoint hospedado e
pergunte sobre desemprego, emprego, salários, jornada e outros indicadores de trabalho por país,
ano, sexo e idade. Roda em Cloudflare Workers via Streamable HTTP e consulta a API SDMX REST
oficial do ILOSTAT.

> **Projeto independente.** Este é um cliente não oficial, construído pela comunidade, da API
> pública do ILOSTAT — sem afiliação nem endosso da Organização Internacional do Trabalho.
> Os dados permanecem © OIT sob CC BY 4.0; ver [Licença dos dados e atribuição](#licença-dos-dados-e-atribuição).

Toda resposta carrega um **bloco de proveniência** (URL da fonte, vintage dos dados, instante
real da extração, licença, citação da OIT) — números exatos com trilha de auditoria, não
palpites da base de treino.

## Perguntas que ele responde

Em linguagem comum, dentro do cliente MCP — quem escolhe a ferramenta e os filtros é o
assistente:

- "O que aconteceu com o desemprego no Brasil desde 2015?" (`ilo_get_data`)
- "Compare o desemprego juvenil entre Brasil, México e África do Sul." (`ilo_compare_countries`)
- "De quanto é a diferença salarial entre homens e mulheres, e onde a OIT publica isso?"
  (`ilo_search_indicators` → `ilo_get_data`)
- "Que fatia do emprego na Índia é informal?" (`ilo_search_indicators` → `ilo_get_data`)
- "Qual dataflow do ILOSTAT traz rendimento médio mensal por sexo e atividade econômica?"
  (`ilo_search_indicators`)
- "Que códigos de país, idade e sexo posso usar como filtro deste indicador?"
  (`ilo_list_dimension_values`)
- "Faça um perfil do mercado de trabalho do Vietnã." (`ilo_country_labour_profile`)

**Pergunte com a sua palavra, não com a da OIT.** O ILOSTAT é escrito em inglês estatístico
britânico e a busca casa o nome do dataflow — por isso a palavra do dia a dia (ou a grafia
americana) devolvia *nada*. Medido nos 1.212 dataflows do catálogo oficial em 13/09/2026, e
corrigido na 0.6.0: a busca traduz o termo e avisa que traduziu.

| você pergunta | achava antes | a OIT escreve | acha |
| --- | ---: | --- | ---: |
| `labor`, `labor force` | 0 | labour, labour force | 176, 122 |
| `wages`, `salary` | 0 | earnings | 107 |
| `informality` | 0 | informal | 133 |
| `gender` | 2 | sex | 1.131 |
| `productivity` | 0 | output per worker | 4 |
| `jobless` | 0 | unemployment | 108 |

## Comparação com as alternativas

Quem já trabalha com o ILOSTAT tem boas ferramentas, e este servidor **não substitui nenhuma
delas** — ele ocupa outro lugar da cadeia: responde a pergunta no ponto onde ela é feita, dentro
do assistente, com fonte, safra e licença grudadas na resposta. Detalhe, exemplos lado a lado e
os números medidos em
[`docs/alternatives.md`](https://github.com/SidneyBissoli/ilo-mcp-server/blob/main/docs/alternatives.md)
(em inglês).

| Ferramenta | O que é | Quando preferir |
| --- | --- | --- |
| **ilo-mcp-server** (este) | Servidor MCP remoto, hospedado, nada para instalar: 6 ferramentas sobre os ~1.200 dataflows do ILOSTAT, com bloco de proveniência por resposta | A pergunta é feita num assistente (Claude, ChatGPT, Cursor, Claude Code) e a resposta precisa ser auditável |
| [Rilostat](https://ilostat.github.io/Rilostat/) 2.5.0 (R, CRAN) | **O pacote R da própria OIT**, escrito por gente da OIT: download em lote, metadados, filtro e remodelagem | Você está em R e quer a base inteira num data frame, para analisar |
| [sdmx1](https://pypi.org/project/sdmx1/) 2.27.0 / [pandaSDMX](https://pypi.org/project/pandasdmx/) 1.10.0 (Python) | Clientes SDMX genéricos; a OIT é uma das ~36 fontes que eles conhecem | Seu pipeline é Python e você quer objetos SDMX, ou o mesmo código para várias agências |
| [DBnomics](https://db.nomics.world/ILO) (API, `dbnomics` no Python, [rdbnomics](https://cran.r-project.org/package=rdbnomics) 0.6.4 no R) | Agregador que republica 1.071 bases da OIT ao lado de outros provedores, numa API só | Você quer séries da OIT junto com FMI, OCDE e Eurostat na mesma interface |
| [API SDMX REST do ILOSTAT](https://ilostat.ilo.org/resources/sdmx-tools/) | A própria fonte, que este servidor consulta | Você está construindo o seu próprio cliente |
| [cyanheads/ilostat-mcp-server](https://github.com/cyanheads/ilostat-mcp-server) 0.1.2 | Outro servidor MCP do ILOSTAT, hospedado ou local: separa, linha a linha, valor de pesquisa de estimativa modelada da OIT, aceita até 300 países por chamada e guarda resultados grandes em tabelas consultáveis por SQL | Você precisa distinguir valor medido de estimativa modelada linha a linha, ou de muitos países e SQL sobre uma extração grande |
| [Pipeworx mcp-ilostat](https://github.com/pipeworx-io/mcp-ilostat) 0.1.4 | Pacote ILOSTAT do gateway Pipeworx: chave SDMX montada por posição, resposta sem fonte, licença nem status do valor | Você já usa o gateway Pipeworx e quer o ILOSTAT ao lado das outras fontes dele |

**Não use este servidor quando** precisar da base inteira em vez de uma resposta (o download em
lote do Rilostat é a ferramenta certa), quando a pergunta não for de estatística do trabalho
publicada pela OIT (educação → UNESCO UIS, contas nacionais → FMI/Banco Mundial) ou quando
precisar de microdado: o ILOSTAT publica agregados, e este servidor também.

**Servidores irmãos**, mesmo desenho e mesmo bloco de proveniência, para outras fontes oficiais:
[IBGE](https://ibge.sidneybissoli.com), [BCB](https://bcb.sidneybissoli.com),
[Senado](https://senado.sidneybissoli.com), [SIH/SUS](https://sih.sidneybissoli.com) (internações
hospitalares do DATASUS) e [terminologias médicas](https://medical.sidneybissoli.com) (CID-10,
CID-11, LOINC, RxNorm, ATC, MeSH).

## Use (hospedado — sem configuração)

Aponte qualquer cliente MCP para o endpoint Streamable HTTP:

```
https://ilo.sidneybissoli.com/mcp
```

Claude Desktop / Claude Code e outros clientes com suporte nativo a servidores remotos:

```json
{
  "mcpServers": {
    "ilostat": {
      "url": "https://ilo.sidneybissoli.com/mcp"
    }
  }
}
```

Para clientes que lançam servidores MCP como comando, use a ponte
[`mcp-remote`](https://www.npmjs.com/package/mcp-remote):

```json
{
  "mcpServers": {
    "ilostat": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://ilo.sidneybissoli.com/mcp"]
    }
  }
}
```

O hostname `ilo-mcp-server.sidneybissoli.workers.dev` também é servido, como secundário.

### ChatGPT (Deep Research)

O deep research do ChatGPT (e o company knowledge, e os workflows de pesquisa da API Responses) só usa um servidor MCP que exponha exatamente `search` e `fetch` — este servidor expõe, além das ferramentas `ilo_*`. Aponte o conector para o endpoint hospedado, sem chave:

```
https://ilo.sidneybissoli.com/mcp
```

`search` ranqueia a consulta contra o catálogo inteiro de dataflows do ILOSTAT (~1.200 dataflows SDMX — emprego, desemprego, salários, jornada, informalidade, indicadores de trabalho dos ODS) e devolve `{ id, title, url }` (`ind:<DATAFLOW_ID>`, ex. `ind:DF_UNE_2EAP_SEX_AGE_RT`); `fetch` devolve o dataflow em Markdown legível — nome, vintage dos dados, dimensões e codelists, a seleção padrão da OIT e como consultá-lo com `ilo_get_data` — com a página pública do data explorer do ILOSTAT como `url`, que é o que o ChatGPT cita. As duas carregam o mesmo bloco de proveniência das outras ferramentas, em `structuredContent` e `_meta` (o canal de texto é o JSON do contrato). No modo desenvolvedor do ChatGPT (Settings → Security and login → Developer mode) qualquer ferramenta é chamável — as `ilo_*` continuam sendo as ferramentas para dados.

## Rodar localmente (stdio)

Prefere não passar suas consultas por um host de terceiros? O **mesmo servidor** também roda
como **processo stdio local**, falando direto com a API oficial do ILOSTAT — mesmas 6 tools, resources e
prompts, mesmos limites, mesmo bloco de proveniência, sem Cloudflare no caminho.

Sem instalação — o pacote está no npm ([`ilo-mcp-server`](https://www.npmjs.com/package/ilo-mcp-server), Node ≥ 20):

```json
{
  "mcpServers": {
    "ilostat": {
      "command": "npx",
      "args": ["-y", "ilo-mcp-server"]
    }
  }
}
```

Ou a partir do código-fonte:

```bash
git clone https://github.com/SidneyBissoli/ilo-mcp-server
cd ilo-mcp-server
npm install
npm run build
node dist/cli.js   # serve MCP via stdio (Ctrl+C para parar)
```

(e aponte o cliente para `node /caminho/para/ilo-mcp-server/dist/cli.js`).

Diferenças em relação ao servidor hospedado, todas por ausência dos bindings da Cloudflare: o
cache SDMX fica na memória do processo (estruturas e codelists são reaproveitadas dentro da
sessão, não entre sessões); o catálogo de busca é baixado do endpoint oficial na primeira busca
(o `retrieved_at` real dele é reportado na proveniência); sem métricas de uso, rate limit ou
autenticação. Logs vão para **stderr** — stdout carrega só o JSON-RPC. O `Dockerfile` do
repositório constrói este runtime (usado pelo registro Glama).

## Tools

| Tool | O que faz | Fonte |
|---|---|---|
| `ilo_search_indicators` | busca ~1.210 dataflows por palavra-chave (paginação por `offset`) | catálogo local (sem chamada à fonte) |
| `ilo_get_indicator_metadata` | dimensões, codelists, vintage e seleção padrão de um dataflow | estrutura em cache (miss → fonte) |
| `ilo_list_dimension_values` | códigos válidos de uma dimensão (paginação por `offset`) | codelist em cache (miss → fonte) |
| `ilo_get_data` | observações filtradas por dimensão e período | 1 chamada REST ao vivo por consulta |
| `search` | contrato Deep Research do ChatGPT: ranqueia a consulta contra o catálogo inteiro de dataflows, devolve `{ id, title, url }` (`ind:<DATAFLOW_ID>`) | índice em memória construído do catálogo local (24 h) |
| `fetch` | contrato Deep Research do ChatGPT: um dataflow em Markdown legível com a página pública do data explorer como `url` | estrutura em cache (miss → fonte) |

Fluxo típico: `ilo_search_indicators` → `ilo_get_indicator_metadata` / `ilo_list_dimension_values`
para descobrir os códigos válidos de filtro → `ilo_get_data` com filtros de país e período.

Toda resposta carrega o **bloco de proveniência** do portfólio
([`@sbissoli/mcp-provenance`](https://www.npmjs.com/package/@sbissoli/mcp-provenance), modos
`concise`/`detailed` via parâmetro `provenance_mode`) em três canais: `structuredContent`,
`_meta` com namespace (`com.sidneybissoli.ilostat/*`) e rodapé de texto.

## Resources e prompts

Três **resources** (estáticas, `text/markdown`, sem chamada à fonte) que o cliente pode anexar ao
contexto antes de chamar tools — poupam as 2–3 chamadas de descoberta ("qual dataflow, quais
códigos") que a maioria das sessões gasta:

| URI | Conteúdo |
|---|---|
| `ilostat://guide` | fluxo das tools, convenções estáveis de códigos (`REF_AREA` ISO3 + agregados `X`, `SEX`, `AGE`, `FREQ`, sufixos dos ids de dataflow), limites, regras de citação |
| `ilostat://reference/key-dataflows` | ids de dataflow verificados, por tema (desemprego, emprego, participação, salários, horas, informalidade, NEET, ODS 8, produtividade) |
| `ilostat://reference/provenance` | significado de cada campo de proveniência e como citar a OIT |

Três **prompts** — workflows prontos que encadeiam as tools e terminam nas regras de citação
(argumentos são strings; os de período são opcionais):

| Prompt | Argumentos | Resultado |
|---|---|---|
| `ilo_country_labour_profile` | `country`, `start_period`, `end_period` | perfil do mercado de trabalho de um país (desemprego, participação, razão emprego/população, informalidade, NEET, rendimentos, horas) |
| `ilo_compare_countries` | `countries`, `indicator`, `start_period`, `end_period` | tabela comparativa entre países/agregados numa única chamada de dados, sinalizando estimativas modeladas vs. dados reportados |
| `ilo_indicator_trend` | `indicator`, `country`, `start_period`, `end_period` | série temporal de um indicador com primeiro/último valor, pico/vale e quebras (`OBS_STATUS`) |

Todo id de dataflow citado nas resources e prompts é conferido contra o seed do catálogo pela
suíte de testes — a documentação nunca aponta para um id que a busca não encontraria.

## Comportamento e limites

- **`REF_AREA` é obrigatório em `ilo_get_data`, até 30 áreas por chamada.** O gateway da OIT
  expira (HTTP 504) em consultas irrestritas, então o servidor nunca emite uma; para painéis
  amplos, divida as áreas em lotes e/ou pagine por período (`start_period`/`end_period`). A
  mensagem de erro explica como.
- **`ilo_get_data` devolve no máximo 75 observações por chamada (padrão 50), em ordem estável**
  (dimensão a dimensão, período por último): `total_rows` diz quantas a seleção tem, e
  `offset`/`next_offset` percorrem o resto (desde a 1.8.0). Medido em 02/12/2026: seis países
  sem filtro de sexo/idade davam 504 observações, ~450 mil caracteres numa resposta só; uma
  página de 75 tem ~66 mil.
- **Linha marcada `period_after_release`** é de um período que não tinha terminado na edição do
  dataflow (`data_vintage`), então não pode ser observação: nas estimativas modeladas da OIT é
  estimativa do ano corrente ou projeção (desde a 1.8.0). A própria OIT só marca o ano observado
  de referência (`OBS_STATUS` "Real value"); os anos seguintes vêm sem status algum.
- **Resposta vazia nomeia o código que não existe** na codelist da dimensão (ex.: `SEX: "T"` →
  "does not exist in CL_SEX (similar: SEX_T…)"), em vez de uma dica genérica (desde a 1.8.0).
- **Uma chamada REST ao vivo por consulta de dados.** Dados nunca são cacheados — todo resultado
  de `ilo_get_data` é buscado no ILOSTAT no momento da requisição. Estruturas de dataflow (TTL
  24 h) e codelists (TTL 7 dias, compartilhadas entre dataflows) ficam em cache.
- **`data_vintage`** é a data da última atualização do dataflow publicada pela OIT (annotation
  `LAST_UPDATE`, normalizada para ISO).
- **`retrieved_at` é sempre o instante real da extração no ILOSTAT**, preservado junto a
  qualquer valor cacheado — nunca o momento do build ou da resposta. Respostas vindas de cache
  dizem isso (`served_from_cache: true`).
- **O catálogo de indicadores é um snapshot local** (~1.220 dataflows), renovado pelo próprio
  Worker toda segunda às 06:00 UTC a partir do catálogo oficial da OIT (desde a 1.8.0; até então
  só à mão, e em 02/12/2026 tinha quatro meses e não via oito dataflows novos). O `retrieved_at`
  dele é reportado na proveniência de `ilo_search_indicators`, então a idade do catálogo é
  sempre visível.
- **Toda chamada à fonte leva um User-Agent identificável** (URL do serviço + contato), para que
  os administradores da OIT consigam chegar ao operador.
- **Idioma: inglês; fuso: UTC** (os dados da OIT são publicados em inglês).

### Campos de proveniência

- **`derived`** — `true` só para transformação real (agregação, taxa calculada pelo servidor,
  interpolação, harmonização), sempre com `derivation_note`; conversão de unidade e
  arredondamento não contam. Este servidor não transforma valores, então `derived` é sempre
  `false` (e ausente do bloco conciso).
- **`notices`** (`ilo_get_data`) — cada valor distinto de `OBS_STATUS` (canal de
  status/ressalva do SDMX, ex.: "Break in series"), `UNIT_MEASURE` e `UNIT_MULT` (ex.:
  "Thousands": unidade e escala são parte do número) encontrado nas linhas, com o número de
  observações que o trazem — e, desde a 1.8.0, o texto livre da OIT `SOURCE` (a pesquisa de
  origem do valor) e as notas (`NOTE_SOURCE`, `NOTE_INDICATOR`, `NOTE_CLASSIF`), de modo que a
  troca de pesquisa no meio da série aparece como duas linhas de `SOURCE` (Brasil 2010–2024: PNAD,
  depois PNAD Contínua). Repetido no rodapé de texto; ausente quando não há o que dizer.
  Atributos técnicos por observação (`DECIMALS` etc.) permanecem nas linhas
  (`rows[].attributes`).
- **`revision`** (desde o contrato 1.3, servidor 1.6.4) — sempre `current`: o ILOSTAT serve só
  a release vigente e pode revisá-la depois; nas respostas com dados, a nota diz que a OIT
  reestima as séries modeladas (ids `_2`) a cada release, anos passados inclusive.

### Impressão digital da superfície, conferível pelo registro

Cada release publica, na sua entrada do [MCP Registry](https://registry.modelcontextprotocol.io),
o sha256 da superfície que esta versão serve (`initialize`, tools, resources, prompts) e quais
métodos respondem sem credencial. Mudar a superfície sem subir a versão reprova o build; a
impressão digital no registro deixa o cliente conferir o mesmo do lado dele. Forma canônica e
procedimento: [SPEC.md do `@sbissoli/mcp-surface`](https://github.com/SidneyBissoli/mcp-br-commons/blob/main/packages/mcp-surface/SPEC.md)
(em inglês). Para conferir por conta própria (Node 18+, sem dependência):

```sh
curl -sO https://raw.githubusercontent.com/SidneyBissoli/mcp-br-commons/main/packages/mcp-surface/exemplos/verify.mjs
node verify.mjs io.github.SidneyBissoli/ilo-mcp-server
```

## Licença dos dados e atribuição

- Dados e metadados do ILOSTAT: **CC BY 4.0** (desde 03/05/2023; licença verificada em
  04/08/2026).
- Atribuição à OIT em toda resposta (campo `citation`):
  `International Labour Organization, ILOSTAT, https://ilostat.ilo.org/data/, accessed <data>.`
- O logo da OIT não é usado. Este serviço não é endossado pela OIT.

## Self-hosting / desenvolvimento

Tudo abaixo só é necessário para rodar a sua própria instância — **não** é preciso para usar o
servidor público.

```bash
npm install
npm run typecheck && npm test   # suíte offline (parsers, chave, tools, contrato de saída, resources/prompts, catálogo em memória, vocabulário, fixtures de evals)
npm run dev                     # http://localhost:8787/mcp (Worker)
npm run build && npm start      # runtime stdio (dist/cli.js)

# Seed do catálogo (D1) — necessário antes do primeiro uso:
node scripts/seed-catalog.mjs   # baixa via curl e gera scripts/seed-catalog.sql
npx wrangler d1 execute ilostat-catalog --local  --file=scripts/seed-catalog.sql
npx wrangler d1 execute ilostat-catalog --remote --file=scripts/seed-catalog.sql

npm run deploy
node scripts/smoke-mcp.mjs      # smoke test contra a produção (initialize → 6 tools → search → fetch → erros)
npm run manifest:lhm            # regenera tools/resources/prompts do lhm.plugin.json a partir do servidor real
# (o seed também grava tests/fixtures/catalog-ids.txt — a lista de ids versionada contra a qual os testes conferem resources/prompts)
```

Bindings (ver `wrangler.jsonc`): KV `SDMX_CACHE`, D1 `CATALOG_DB`, Durable Object `USAGE`
(contadores de uso em SQLite), `CF_VERSION_METADATA`. Autenticação Bearer opcional
(`wrangler secret put API_KEY`); rate limit token-bucket por IP.

Notas para operadores:

- O ILOSTAT devolve JSON só quando negociado via header `Accept`
  (`application/vnd.sdmx.{structure,data}+json`); `?format=` é ignorado e devolve XML.
- O gateway da OIT responde HTTP 500 (`languageTag1`) ao header `Accept-Language: *` que o
  `fetch` do Node (undici) envia por padrão; por isso toda chamada à fonte define
  `Accept-Language: en` explicitamente (o runtime da Cloudflare não envia esse header, então o
  Worker nunca foi afetado). Ele também espera um User-Agent identificável.
- **Atualização do catálogo** é automática desde a 1.8.0: um Cron Trigger semanal (segunda,
  06:00 UTC) roda o `scheduled` de `src/index.ts`, que baixa o catálogo oficial e troca o
  conteúdo do D1 numa transação só. Catálogo com menos de 100 dataflows, ou mais de 10% menor que
  o atual, é recusado e o antigo fica (a falha aparece no painel de Cron Triggers). Os comandos de
  seed acima continuam valendo para um D1 novo ou para renovar na hora. Consultas de dados são
  sempre ao vivo, então só o catálogo de busca pode envelhecer — e a idade dele é exposta na
  proveniência.

## Evals

[`@sbissoli/mcp-evals`](https://www.npmjs.com/package/@sbissoli/mcp-evals): 24 fixtures em
`evals/fixtures/queries.ts`, validadas offline em `npm test`. A rodada com modelo real
(`npm run eval`) usa a API da Anthropic e exige `ANTHROPIC_API_KEY` (sem a chave, sai com
instruções). Rodada de 07/08/2026: **top-1 100% (24/24)** — `evals/results/`.

**End-to-end**: 10 perguntas complexas com resposta única verificável em
`evals/e2e/evaluation.xml`, respostas validadas manualmente contra a produção
(`evals/e2e/validacao-respostas.md`). Rodada de 07/08/2026 (Sonnet): **9/10 string exata;
10/10 substantivo** — `evals/results/2026-08-07-e2e.md`.

## Endpoints

| Rota | Finalidade |
|---|---|
| `/` | landing page (identidade do serviço + contato — pública) |
| `/health` | liveness |
| `/status` | versão, contagens/nomes de tools, resources e prompts, versão do contrato de proveniência, deploy corrente (alimenta os badges do README) |
| `/metrics` | uso agregado (só o endpoint MCP; sem IPs, sem conteúdo de consulta) |
| `/.well-known/mcp/server-card.json` | server card MCP para scanners de diretório (`serverInfo`, tools, resources, prompts — derivado do servidor em execução) |
| `/mcp` | MCP Streamable HTTP |

## Segurança

Snyk Agent Scan (07/08/2026): **aprovado** — relatório em
[`security/`](security/2026-08-07-snyk-agent-scan.md).

## Licença

Código: [MIT](LICENSE.md). Dados: ILOSTAT, CC BY 4.0 (ver "Licença dos dados e atribuição" acima).

## Privacidade

Política de privacidade do serviço hospedado: [PRIVACY.md](PRIVACY.md).

## Contato

Sidney da Silva Pereira Bissoli — sbissoli76@gmail.com. Este serviço não é endossado pela OIT.
