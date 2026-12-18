# Changelog

Formato: [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). Versões
seguem o `package.json` (espelhado em `server.json`, `src/config.ts` e
`lhm.plugin.json` pelo hook `version`). Uma versão = um deploy em
`https://ilo.sidneybissoli.com` e uma publicação no npm (`ilo-mcp-server`,
runtime stdio) e no MCP Registry. A data de cada seção é a de publicação no npm
(`npm view ilo-mcp-server time`), em UTC.

**O histórico anterior à 1.4.0 foi reconstruído em 2026-10-08**, porque este arquivo
só nasceu na 1.4.0 e o resto vivia no `ROADMAP.md`, que fica fora do git. Fontes: as
tags `v*` e os commits de cada intervalo, as notas das releases do GitHub e as datas
do npm. Lacunas registradas:

- **Antes do npm:** a 0.1.0 (MVP, 07/08/2026, 4 tools e proveniência v1.0) e a 0.2.0
  (07/08, só ILOSTAT, prefixo `ilo_`) foram numeradas sem tag; a 0.2.1 e a 0.2.2
  (18/08) têm tag — a 0.2.2 também release no GitHub — e foram ao MCP Registry como
  servidor remoto, mas nunca ao npm. O pacote ficou publicável no commit `b9b26fc`
  (18/08), e a 0.3.0 é a primeira versão no npm.
- **Sem tag e sem release:** 0.3.1 (só npm; o commit da versão é `2d4da80`).
- **Com tag e sem release no GitHub:** 0.3.2, 0.4.0, 0.5.0 e 0.6.1.
- **Numeradas e nunca publicadas:** 0.7.0 e 0.8.0 (22 e 23/09); o trabalho delas saiu
  na 1.0.0, como a própria nota da 1.0.0 diz.
- **Datas corrigidas para UTC:** a 1.4.2 e a 1.4.0 estavam com a data local
  (07/10 e 05/10); o npm registra 08/10 e 06/10.

## [Unreleased]

### Fixed

- **O catálogo passa a se renovar na segunda-feira, como documentado** (`0 6 * * MON`): na Cloudflare o dia `1` é domingo, e a renovação saía um dia antes. Nenhum dado servido estava errado. Guarda em `tests/cron-dia.test.ts`.

## [2.2.0] — 2026-12-17

### Added

- **`annotations.title` nas seis tools**, igual ao `title` de cada uma (`search`/`fetch` inclusive). O Claude Connectors Directory lê o título de exibição ali (política do diretório, item 5E). Vem da peça comum (`@sbissoli/mcp-surface/anotacoes`, 0.8.0), não de cópia local; `tests/anotacoes.test.ts` prova pelo `tools/list` com forma de cliente. `@sbissoli/mcp-surface` passa de `devDependencies` a `dependencies`, porque o stdio (`dist/cli.js`) importa o caminho em runtime.

### Changed

- **`PRIVACY.md` completa**: passa a dizer o que a telemetria por chamada grava (tool, desfecho e classe do erro, nomes dos parâmetros, país e organização da rede, idas à OIT), sem IP nem conteúdo de consulta. O que se grava não mudou.
- **Primeira consulta de cada indicador mais rápida.** A estrutura do dataflow passa a ser pedida com `references=datastructure` (~11 KB) em vez de `references=all` (~490 KB, com todas as codelists embutidas, depois conferidas e gravadas uma a uma no KV antes da resposta). Em produção, a primeira consulta levava de 4 a 14 s (medido em 15/12/2026); a estrutura extraída é idêntica pelos dois caminhos em 5 dataflows de famílias diferentes. A codelist é buscada quando pedida (`ilo_list_dimension_values`) ou para explicar um resultado estranho de `ilo_get_data` (área recusada, código sem linha, resposta vazia); consulta válida não faz nenhum pedido a mais. O `source_url` da estrutura na proveniência acompanha a URL nova.
- **Codelist vazia não prova nada**: se a OIT devolver uma codelist sem códigos, `ilo_get_data` não diz mais que um código válido não existe.
- **Sentinela dos `overrides` do npm**, pela peça comum (`@sbissoli/mcp-tool-tests` 0.6.0, `suiteDosOverrides`): o teste `overrides-sentinela.test.ts` reprova, dizendo qual remover, quando o terceiro consertou e um override ficou redundante, ou ninguém mais puxa a dependência. Todo remendo de terceiro passa a ter quem avise que pode sair (pedido do dono, 05/12/2026).
- **Removido o override `sharp`**: a sentinela, na estreia, mostrou que todo pacote que o puxa já pede dentro da faixa consertada; o miniflare passou a fixar o `sharp` 0.35.5, acima do piso 0.35.4 que o override garantia (GHSA-rgj7-g3m4-5g8c, libheif; override de 09/09/2026, "a remover quando o miniflare soltar pin novo"). Dev-only: sai o 0.35.6 que o override puxava e entra o 0.35.5 do pin, dentro da faixa consertada.
- **Removido o override `ws`**: a sentinela reprovou no PR do Dependabot #99 — o miniflare passou a fixar o `ws` 8.23.1, dentro da faixa consertada que o override garantia (`^8.23.0`, GHSA-37g9-w4hg-h9qr; override de 02/12/2026). Ninguém mais puxa o `ws` além do miniflare; dev-only: sai o 8.23.2 que o override levava à raiz e fica o 8.23.1 do pin, aninhado no miniflare.

## [2.1.0] — 2026-12-04

Contrato de proveniência 2.0, **tempo 2: liga a 2.0**. A medição de obtenção sai da resposta e
fica só na telemetria.

### Mudado

- **O servidor emite `contract_version` `"2.0"`** (`src/config.ts`, `PROVENANCE_OPTIONS`). O
  bloco `retrieval` (idas à OIT, tentativas, anomalias superadas, `unstable`) sai do `concise`,
  do `detailed`, do `_meta` e da linha "Unstable retrieval" do rodapé. A chave já era declarada
  opcional no `outputSchema` desde a 2.0.0, por isso minor. A medição continua sendo feita e
  chega à telemetria como antes (`blob11`/`double4`/`double5`).
- **Textos da superfície sem `retrieval`**: a descrição do bloco de proveniência no
  `outputSchema` das tools, a descrição e o conteúdo do resource `ilostat://reference/provenance`
  e o README deixam de apresentá-lo como parte da resposta. Trava da superfície,
  `server.json` e `lhm.plugin.json` regravados.

## [2.0.1] — 2026-12-04

Sem mudança na superfície MCP nem no que a resposta leva.

### Mudado

- **O coletor de rede de `search`/`fetch` passou a ser aberto pelo próprio
  `@sbissoli/mcp-search`** (0.10.0 → 0.11.0), pela opção `withinCall` de
  `registerDeepResearchTools`: ela envolve o handler e as linhas de `record`, e a medição de
  obtenção (idas à OIT, tentativas, anomalias) é lida dentro do escopo da chamada. Sai o `Proxy`
  local sobre `registerTool` que fazia isso desde a 2.0.0. O teste que prova a medição de
  `search`/`fetch` na telemetria continua verde sem o `Proxy` e fica vermelho sem o `withinCall`.
- **`@sbissoli/mcp-telemetry` 0.2.0 → 0.2.1**: `anomalies` aceita `undefined` explícito, e a
  normalização `anomalies ?? []` feita só por causa do tipo saiu de `src/analytics.ts`.

## [2.0.0] — 2026-12-04

Preparação do contrato de proveniência 2.0, **tempo 1: o fio não muda**. Decisão do dono
(04/12/2026): a resposta ao usuário leva só proveniência; a dificuldade de obter o dado (idas à
origem, tentativas, anomalias superadas — o bloco `retrieval`) é do construtor e vai à
telemetria.

### Mudado (quebra de contrato no schema)

- **Major porque o schema do bloco deixou de garantir `retrieval`.** Subiu para as libs do
  contrato 2.0: `@sbissoli/mcp-provenance` 0.5.0, `@sbissoli/mcp-upstream` 0.5.3 e
  `@sbissoli/mcp-telemetry` 0.2.0. No `tools/list`, o `outputSchema` publicado pelo pacote passa a
  declarar `retrieval` sem exigi-lo (e `contract_version` aceita `"2.0"`): quem lia o schema como
  garantia da chave perde a garantia — por isso major, e a trava da superfície foi regravada. O
  fio, porém, não muda: o servidor continua emitindo o contrato 1.3, com `retrieval` no bloco,
  byte a byte como na 1.8.1.

### Adicionado

- **A telemetria passou a gravar a medição de obtenção** em cada linha de chamada de tool do
  Analytics Engine, nas posições fixas do portfólio: `blob11` = anomalias superadas
  (`"http_5xx:1"`), `double4` = idas distintas à OIT, `double5` = tentativas somadas
  (`double2`/`double3` gravam 0). A medição é a do coletor de rede daquela chamada, lida ainda
  dentro do escopo dele (`src/usage-wrap.ts`; para `search`/`fetch`, o coletor passa a envolver
  o callback inteiro que o `@sbissoli/mcp-search` registra). Chamada sem ida à origem (cache,
  catálogo do D1) e linhas de protocolo gravam `""`, 0, 0.

## [1.8.1] — 2026-12-03

Sai das quatro camadas de testes (02–03/12/2026). Ao escolher os argumentos dos casos, uma chamada
com área inexistente devolveu um conselho errado.

### Corrigido

- **Área inexistente em `ilo_get_data` virava "falha da OIT, tente mais tarde".** Medido com curl
  direto (três vezes, sempre igual): um `REF_AREA` fora de CL_AREA ("XYZ", e também "bra" e "Brazil", os
  erros plausíveis de um modelo) faz a OIT responder HTTP 500 com `ORA-00936: missing expression` (o
  banco dela recebe a cláusula de área vazia). Código inexistente nas outras dimensões dá 404, que a
  1.8.0 já explicava. A tool repetia o 500 três vezes, às vezes caía na página HTML 403 do pool, e dizia
  ao modelo que a consulta estava certa. Agora:
  - se **nenhuma** área pedida existe (codelist do cache, gravada pela leitura da estrutura), a chamada
    nem sai, e o erro nomeia o código e sugere o parecido (`"Brazil"` → `BRA`);
  - se **alguma** existe, a OIT responde só com ela (`BRA+XYZ` = 200 com o Brasil) e calava a outra; a
    resposta agora diz, na `hint` e nos `notices`, que `XYZ` não existe, em vez de deixar o modelo
    concluir que "XYZ não tem dado";
  - o 500 `ORA-00936` não é mais repetido e, se chegar (codelist fora do cache), vira erro de código, não
    de queda.

### Testes

- **As quatro camadas** (plano do portfólio de 29/11/2026), pelo `@sbissoli/mcp-tool-tests` 0.4.0
  (`nomesDosParametros: { limite: "limit", paginadores: ["offset"] }`):
  - (1) guarda de cobertura `tests/tool-coverage.test.ts`: toda tool do `tools/list` tem caso, gravação,
    consulta de escolha e pergunta de resposta; toda tool com `limit` tem `offset` e caso amplo;
  - (2) ao vivo `tests/live/tools-live.live.test.ts` e portões de tamanho e de teto
    `tests/live/tamanho.live.test.ts`, no `integration.yml` (segunda 08:00 UTC);
  - (3) reprodução `tests/tools/tool-replay.test.ts`: 11 casos (`tests/support/tool-cases.ts`) contra as
    respostas gravadas da OIT (`npm run fixtures:record`; 11 gravações, 496 KB comprimidas), com o
    portão de tamanho e o total da seleção em toda lista cortada. Provada por mutação: ordem das linhas,
    marca de projeção e aviso de código inexistente, cada um reprova;
  - (4b) avaliação de respostas `evals/answers.ts` + `npm run eval:answers` (`claude -p`, na assinatura):
    7/7 em produção. O catálogo da 4a continua pelo `buildCatalog`: o servidor declara em zod, que ele lê,
    e a guarda (1) já deriva do `tools/list`.
- Duas consultas dos evals de seleção citavam `DF_EAR_4MTH_SEX_ECO_CUR_NB`, um dataflow que nunca existiu
  (escrito de memória em 07/08/2026); agora `DF_EAR_EMTA_SEX_ECO_CUR_NB`, e um teste exige que todo id
  citado esteja no catálogo.

## [1.8.0] — 2026-12-02

Sai da sonda de 02/12/2026 (passo 0 das quatro camadas de testes): as seis tools chamadas em
produção com argumentos fixos e as respostas LIDAS. Seis defeitos, nenhum deles dava erro.
Minor: `ilo_get_data` ganha `limit`/`offset` e campos novos na resposta.

### Corrigido

- **Projeção servida como dado.** `last_n_observations: 1` sobre uma série modelada
  (`DF_UNE_2EAP_SEX_AGE_RT`, edição 2025-12-02) devolvia o Brasil em 2027 sem marca: a OIT só põe
  `OBS_STATUS` "Real value" no ano observado. Linha cujo período não tinha terminado na edição
  (`data_vintage`) agora vem com `period_after_release: true` e um aviso em `notices`
  (`src/ilostat/periods.ts`).
- **Catálogo de busca parado desde 07/08/2026.** O D1 só mudava pelo seed manual; em 02/12 a OIT
  publicava 1.220 dataflows e a busca conhecia 1.213 — oito novos invisíveis a
  `ilo_search_indicators` e a `search` (entre eles "Employment by sex, age and generative AI
  exposure"). O Worker passa a renová-lo sozinho toda segunda às 06:00 UTC (Cron Trigger,
  `src/ilostat/catalog-refresh.ts`), numa transação só, recusando catálogo com menos de 100
  dataflows ou mais de 10% menor que o atual.
- **Resposta sem limite de tamanho.** Seis países sem filtro de sexo/idade davam 504 observações,
  ~450 mil caracteres. `ilo_get_data` devolve no máximo 75 por chamada (padrão 50, medidos ao
  vivo em ~66 mil e ~45 mil caracteres), com `total_rows`, `offset`, `has_more` e `next_offset`,
  e as linhas saem em ordem estável (antes a ordem variava: 2016 vinha antes de 2015).
- **Pesquisa de origem e notas da OIT descartadas.** `SOURCE` e `NOTE_*` vêm como texto livre
  (`value`, sem id) e o parser os jogava fora: no Brasil 2010–2024 sumia a troca PNAD → PNAD
  Contínua e a nota "Break in series: Methodology revised". Agora vêm verbatim nas linhas e
  resumidos em `notices`.
- **Código inexistente com resposta vazia muda.** `SEX: "T"` devolvia zero linhas com dica
  genérica; a dica agora diz que o código não existe na codelist e sugere os parecidos
  (`SEX_T`…). Só lê codelists do cache: nenhuma ida a mais à OIT.
- **`search` prometia consulta em português** e devolvia lista vazia para "desemprego": o texto
  vinha do `@sbissoli/mcp-search`; com a 0.10.0, este servidor declara `queryLanguages:
  "English"`.
- **Rótulos com o apóstrofo de planilha** (`'0-14` → `0-14`): 5 dos 55 rótulos de `CL_AGE`.
  Só sai o apóstrofo seguido de dígito; rótulo, não valor.

### Alterado

- **A leitura do envelope para a telemetria passa a vir do `@sbissoli/mcp-telemetry` 0.1.0**
  (mcp-br-commons): os sete servidores copiavam o mesmo `src/envelope.ts`, e as cópias divergiam.
  Ganha o PRAZO da leitura medido no senado em 01/12/2026: o `subscriptions/listen` do protocolo
  2026-07-28 deixa o stream aberto, e a leitura em `waitUntil` era cancelada pela Cloudflare,
  perdendo a linha de telemetria. `src/envelope.ts` vira adaptador (a regra de classe daqui ligada
  ao pacote, mesmos nomes); os testes do envelope passam sem alteração. Só o Worker muda.

## [1.7.0] — 2026-10-27

Renumerada de 1.6.5 (nunca publicada) para 1.7.0: a superfície publicada mudou (descrições no `outputSchema`), e pela convenção do repositório isso é versão minor.

Só descrições no `outputSchema` das tools: a superfície (`tools/list`) muda em texto, e
campos, tipos e respostas não mudam. Leva também o que estava em [Não publicado] (teste de CI
e dependência, sem efeito no servidor).

### Corrigido
- **Toda propriedade de topo do `outputSchema` tem descrição.** O `mcpscore` 1.29 trouxe a
  regra `tools_output_properties_documented` (LOW, 1 ponto), e a produção caiu nela com 36
  propriedades sem `description`: paginação e listas de `ilo_search_indicators` e
  `ilo_list_dimension_values`, os campos da estrutura em `ilo_get_indicator_metadata`,
  `dataflow` (e seus `id`/`version`/`name`), `columns`, `rows_count` e `rows` em
  `ilo_get_data`, e o `attribution` do envelope de proveniência nas seis tools. O
  `attribution` é descrito uma vez só, em `provenanceOutputShape()`, como o que é: a lista
  canônica das `source_url` dos blocos de proveniência, não um texto de crédito. stdio: a
  regra passa (129/131; a outra falha, `protocol_version_latest`, é do stdio e anterior).

### Alterado
- **Contrato semanal dos dataflows curados: fonte fora ≠ deriva.** O teste
  `tests/key-dataflows-contract.integration.test.ts` passa a rodar em `aoVivo` do
  `@sbissoli/mcp-live-source/vitest` (0.2.0, dev), com a rede pelo `@sbissoli/mcp-upstream`
  (^0.5.1, antes ^0.4.2 — a 0.5.x só acrescenta `entregaDaOrigem`): SDMX fora (timeout,
  rede, 429, 5xx) depois de 3 idas = teste **pulado** e anotado como `Fonte indisponível` —
  job verde, o painel do portfólio conta as noites —; só a asserção (dataflow sumiu ou foi
  renomeado) é deriva, vermelho rotulado `Deriva de formato`. Antes, o HTTP 500
  determinístico do `allstubs` (27/09–04/10/2026) ficava vermelho igual a deriva (item
  `mcp:fonte-indisponivel-nao-e-deriva`). Página HTML com 200 é ambígua (repete; se
  persistir, `Ambíguo`). Rodada local: 1 de 1 em 48 s.
- **Smoke pós-deploy: fonte fora ≠ deploy quebrado.** `scripts/smoke-mcp.mjs` decidia
  por REGEX sobre o texto da tool (`/50\d|timeout|tempo limite|gateway/`): `isError` com
  texto fora dela era vermelho, e o painel abria "Deploy FALHOU" para deploy que não falhou
  (medido no portfólio em 22/10/2026: o bcb reprovou duas reexecuções com o SGS em 502 e o
  ibge ficou vermelho com o IBGE recusando conexões de parte das nuvens; a classe do erro da
  origem não viaja no fio). Agora o roteiro corre no `criarSmoke` do
  `@sbissoli/mcp-live-source` (^0.3.0, dev, antes ^0.2.0): tool com `isError` inesperado →
  sonda direta na fonte que a verificação nomeia → fonte fora = `::warning title=Fonte
  indisponível`, saída 0; fonte servindo = vermelho com o texto da tool. Verificação que
  lança (asserção, HTTP, JSON-RPC) é defeito do deploy e não sonda; erro pedagógico (sem
  `REF_AREA`, >30 áreas, id desconhecido no `fetch`) é `esperaErro`. Duas sondas, um host
  e dois backends: `sdmx-estrutura` (`/dataflow/ILO/DF_UNE_2EAP_SEX_AGE_RT/latest`, aceita
  se `data.dataflows[0].id` é o dataflow) e `sdmx-dados` (uma série × uma observação,
  `lastNObservations=1`, aceita se `data.dataSets[0].series` tem chave; prazo de 30 s —
  medida entre 2 e 15 s). `ilo_search_indicators` e `search` leem o catálogo D1
  (`sondas: []`: falha ali é nossa); as dependentes da busca saem "não medidas" se ela
  falhar. Medido no mesmo dia: o pool da OIT tem três servidores e dois deles respondiam
  403 com a página HTML do IIS (~60% dos pedidos), que o classificador lê como "de pé" —
  a sonda repete esse 403 até 3 vezes, como o servidor (`retryUpstream`). Novo
  `--sonda` (sai 0 se as sondas servem, 2 se não): o que se lê num deploy vermelho.
  Mesmos 14 checks de antes. Provas: `--sonda` 0 com as duas servindo;
  `SMOKE_SONDA_SDMX_ESTRUTURA=http://127.0.0.1:9/nada` → 2; produção 14 de 14, saída 0.
  **Mesma noite, `@sbissoli/mcp-live-source` ^0.3.1 (pedido do dono):** o pacote passa a
  ler 4xx COM PÁGINA HTML como fonte fora — se os três servidores do pool estiverem na
  página de erro, a sonda diz "FORA (respondeu HTTP 403 com página HTML …)" e a tool que
  falhou vira aviso, não vermelho; a repetição 3× continua, para não avisar à toa.
  **E `^0.4.0` (23/10/2026, decisão do dono):** tool que falhou com a fonte DE PÉ é chamada
  de novo uma vez antes de ser julgada — passou na 2ª = soluço da origem (aviso); falhou de
  novo = vermelho. Medido no bcb: a sonda mínima respondia do cache enquanto pedidos pesados
  caíam por timeout. Só o lock muda aqui.

## [1.6.4] — 2026-10-15

Tempo 2 do contrato de proveniência 1.3: o que a 1.6.0 passou a ACEITAR no esquema passa a
SAIR nas respostas, sete dias depois, como manda o rollout em dois tempos. A superfície
(`tools/list`) não muda (`surface.lock.json` idêntico).

### Alterado
- **O servidor emite o contrato 1.3.** O bloco `concise` leva `revision` em toda resposta
  (`current`: o ILOSTAT serve só a release vigente e pode revisá-la; nas respostas com
  valores, a nota de que a OIT reestima as séries modeladas, ids `_2`, a cada release) e
  `notices` quando o dado tem aviso — em `ilo_get_data`, a contagem de cada OBS_STATUS,
  UNIT_MEASURE e UNIT_MULT das linhas, que agora também sai no rodapé de texto ("Notices from
  the source: …"). Sem aviso, `notices` fica ausente, não vazio. `derived` nunca sai: o
  servidor não calcula valores.

### Documentação
- O guia de proveniência (resource), o de convenções e o README/LEIA-ME diziam que `notices`
  reproduz só o OBS_STATUS, "verbatim": inclui unidade e escala, e são contagens. O guia e o
  README/LEIA-ME passam a descrever `revision`.

## [1.6.3] — 2026-10-15

A superfície (`tools/list`) não muda.

### Corrigido
- **403 com página HTML da OIT agora é repetido.** No smoke do deploy da 1.6.2 (15/10/2026),
  `ilo_get_indicator_metadata` recebeu 403 da API SDMX numa estrutura de dataflow, e a mesma
  chamada passou 1 s depois; direto, a OIT respondia 200. A página é a de erro do IIS, e a OIT
  serve a API por um balanceador atrás da Cloudflare: um servidor do pool recusa e o próximo
  responde. Antes, o 403 caía como 4xx comum — uma tentativa só, e o usuário recebia o erro que
  a segunda tentativa teria evitado. Agora repete com a política de sempre (até 3 tentativas,
  1 s → 4 s) e entra no `retrieval` como anomalia `http_4xx` superada. Só a página HTML
  repete: um 403 da própria API (SDMX/JSON) seria recusa de verdade. Raro em produção: na
  telemetria de 60 dias há quatro falhas da classe `fonte`, todas do dono ou do CI.

## [1.6.2] — 2026-10-15

Só documentação: código e superfície (`tools/list`) não mudam. A versão sobe para o
README novo chegar à página do npm.

### Adicionado
- **Comparativo com os outros dois servidores MCP do ILOSTAT** em
  `docs/alternatives.md` (seção "Other ILOSTAT MCP servers") e duas linhas novas na tabela
  de alternativas do README e do LEIA-ME: cyanheads/ilostat-mcp-server 0.1.2 e Pipeworx
  mcp-ilostat 0.1.4. Medido em 14/10/2026 nos três endpoints hospedados, como um cliente MCP:
  `tools/list` (6 tools/47,5 KB aqui, 8/80,2 KB no cyanheads, 44/119,5 KB no gateway
  Pipeworx), a mesma pergunta (desemprego no Brasil 2015–2024: os mesmos dez valores nos
  três; 14,7 KB aqui, 5,3 KB no cyanheads, 2,5 KB no Pipeworx depois de 55,7 KB de
  estrutura para montar a chave) e o vocabulário da pergunta (`wages`, `informality`,
  `labor force` e `gender pay gap` dão zero no Pipeworx; `informality` dá zero no
  cyanheads). Diz também onde os outros são melhores: o cyanheads separa valor medido de
  estimativa modelada linha a linha, aceita 300 áreas e tem SQL sobre resultados grandes.
  Segunda ação GEO aprovada pelo dono em 05/10 (`geo:ilo-mcp-server`).
- Dependências desde a 1.6.1: grupo minor-and-patch (#51) e `@sbissoli/mcp-surface` ^0.6.0
  (#50).

## [1.6.1] — 2026-10-08

Conserto de proveniência: a data de extração não pode ser mais nova que a parte mais
antiga da resposta (contrato §3). A superfície (`tools/list`) não muda.

### Corrigido

- **`ilo_get_data` dizia "extraído agora" sobre uma parte de até 24 h atrás.** A resposta
  junta duas leituras: a estrutura do dataflow (cache KV, 24 h), de onde saem o
  dataflow e o `data_vintage`, e os dados, buscados agora. O bloco levava só o instante
  dos dados e `served_from_cache: false`. Medido em produção em 08/10/2026: o bloco ficou
  10 s mais novo que a estrutura que deu o vintage; com o cache, até 24 h. Agora o
  `retrieved_at` é o mais antigo das duas, e `field_sources` diz de quando é cada uma — a
  parte dos dados sem vintage próprio, porque a OIT pode ter atualizado o dataflow depois
  de a estrutura entrar no cache.
- **`ilo_list_dimension_values`, o mesmo com estrutura × codelist** (cache de 7 dias):
  topo = a mais antiga, `served_from_cache` só quando as duas vieram do cache.
- O acerto de KV passa a entrar no coletor da chamada (`recordCache`) com o instante da
  extração original; não conta em `retrieval`, que é só ida à origem.
- A citação continua datada pelo acesso ao endereço dos dados, o que de fato foi acessado.
- O resource `ilostat://reference/provenance` explica o caso das duas leituras.

## [1.6.0] — 2026-10-08

Contrato de proveniência: tempo 2 da v1.2 e tempo 1 da v1.3
(`@sbissoli/mcp-provenance` 0.4.0). O fio das tools não muda além do
`contract_version`: o ilo não funde sub-fontes, então a 1.2 não acrescenta
`field_sources` a nenhuma resposta.

### Alterado

- O servidor emite o contrato **1.2** (`contractVersion` no contexto de
  proveniência): `contract_version` passa a `"1.2"` no modo `detailed`, no `/status`
  (`provenance_contract`) e no resource `ilostat://reference/provenance`, que ecoam a versão do
  contexto, nunca um literal.
- O `outputSchema` das tools passa a **declarar** as chaves opcionais da 1.3
  (`notices`, `derived`, `derivation_note`, `revision`), pelo esquema importado do
  pacote. A superfície declarada muda (trava e `server.json` regravados); nenhuma
  resposta as emite ainda — a 1.3 se liga numa versão posterior, depois de os
  conectores renovarem o esquema.
- Os blocos passam a informar a **`revision`** (fica no canônico; sai no fio só com a
  1.3): `current` em toda resposta, e em `ilo_get_data` com a nota que o servidor já
  publicava sobre revisões (a OIT revisa números publicados e reestima as séries
  modeladas, ids `_2`, a cada release). `final` não se usa, nem quando o `OBS_STATUS`
  marca o valor; o `OBS_STATUS` segue em `notices`, verbatim.
- Textos que fixavam a versão do contrato ("contract v1.1", "bloco de proveniência
  v1.0") passam a não citar número: a descrição do bloco no `outputSchema`, o README e o
  LEIA-ME.
- Dependências: `@sbissoli/mcp-provenance` ^0.4.0, `@sbissoli/mcp-upstream` ^0.4.2.

## [1.5.0] — 2026-10-08

O que cada número é, e em que versão. Um leitor do artigo do bcb no dev.to (Daniel
Oliveira, sobre os dados XBRL da SEC) apontou que o período e a versão de cada número
precisam vir ditos. Medido aqui: o servidor já repassa `FREQ`, `TIME_PERIOD` e o
`OBS_STATUS` por linha, e o `data_vintage` é o `LAST_UPDATE` do dataflow — mas nada dizia
que os valores podem mudar entre releases.

### Alterado

- `ilo_get_data` e as `instructions` dizem como ler cada observação (`TIME_PERIOD` com o
  `FREQ`; `OBS_STATUS` quando presente: quebra de série, valor estimado ou provisório) e
  que todo valor é o da release datada no `data_vintage`: a OIT revisa números publicados
  e reestima as séries modeladas (ids com `_2`) a cada release, anos passados inclusive;
  o servidor só devolve a release vigente.
- Superfície declarada nova: trava, `server.json` e `lhm.plugin.json` regravados.

## [1.4.2] — 2026-10-08

A impressão digital da superfície passa a ir **na entrada do MCP Registry**, para o
cliente conferir. **Nenhuma tool, resource, prompt ou resposta muda** — o sha da
superfície declarada é o mesmo travado em 1.4.0 (`1e9f95bd3482`).

### Adicionado

- `server.json` publica, sob `_meta["io.modelcontextprotocol.registry/publisher-provided"]`,
  o sha256 da superfície declarada e quem responde sem credencial no endpoint
  publicado (forma `mcp-surface/1`, SPEC.md do `@sbissoli/mcp-surface` 0.5.0). Um host
  pode recalcular na primeira conexão e recusar, ou pedir nova aprovação, se divergir.
  Ideia de dois leitores do artigo do replay (Mike Dabydeen e Valentina Koniukhova, dev.to).
- `npm run surface:lock` grava o bloco (`mcp-surface registro`); o teste da trava
  reprova `server.json` que publique outra coisa que a trava.
- `publish.yml`: depois do `mcp-publisher publish`, `mcp-surface conferir-registro` lê
  a entrada desta versão no registro e a compara com o endpoint no ar, como um cliente
  faria, sem ler a trava.
- README / LEIA-ME: como conferir por conta própria (`verify.mjs`, sem dependência).

## [1.4.1] — 2026-10-06

Só dependências: SDK do MCP 2.1.0 → 2.3.0 e `agents` 0.24.0 → 0.26.0.
Nenhuma resposta e nenhum esquema mudam (a trava de superfície passou sem
regravar).

### Segurança

- **GHSA-6qxp-vccf-f47h (high) em `@modelcontextprotocol/client`
  2.0.0–2.1.0** ("OAuth client could send credentials to an authorization
  server chosen by the MCP server"): o `client` sobe a 2.3.0. Aqui ele é
  devDependency, importado só pelos testes e pelo gerador do manifesto
  (nenhum `src/` de runtime), sem OAuth — o pacote publicado nunca o
  carregou.
- `source-map-js` 1.2.1 → 1.2.2 (GHSA-68fv-2mgg-jv7q), só de
  desenvolvimento.

### Alterado

- **`@modelcontextprotocol/server` 2.1.0 → 2.3.0 e `agents` 0.24.0 →
  0.26.0**, no mesmo diretório; `wrangler` 4.147.0. O `agents` ainda declara
  o SDK 2.0.0 como peer exato; com o `legacy-peer-deps` do `.npmrc` os dois
  resolvem a MESMA cópia 2.3.0 — conferido em runtime antes do merge.

## [1.4.0] — 2026-10-06

### Alterado

- **`@sbissoli/mcp-provenance` 0.3.0 (contrato v1.2) no tempo 1**, com
  `@sbissoli/mcp-upstream` 0.4.0. O `outputSchema` de todas as tools passa a
  declarar a chave opcional `field_sources` no bloco `concise` (com
  `served_from_cache` opcional por sub-fonte, também no `detailed`), e o
  `contract_version` do `detailed` vira o enum `["1.1", "1.2"]`. É só o que os
  schemas aceitam: **nenhuma resposta muda** — o servidor continua emitindo a
  1.1, byte a byte o que a 0.2.0 emitia, e não preenche `field_sources`.
  Ligar a 1.2 (`contractVersion: "1.2"` no contexto) é o tempo 2. A trava de
  superfície acendeu só por esses schemas; por isso o minor.
- `GET /status` (`provenance_contract`) e a resource
  `ilostat://reference/provenance` ("contract v…") passam a ler a versão que o
  servidor **emite** do contexto de proveniência (`provenance.contractVersion`),
  não a constante do pacote. Hoje continua "1.1"; o vínculo fica certo para o
  tempo 2.

## [1.3.0] — 2026-10-04

### Adicionado

- **Unidade e multiplicador em toda linha de `ilo_get_data`.** `attributes` ganha
  `UNIT_MEASURE_TYPE`, `UNIT_MEASURE` e `UNIT_MULT` (`{id, name}`, por exemplo
  `UNIT_MULT 3 = Thousands`), lidos dos atributos SDMX de série e de dataset da OIT.
  Ficam de fora, nunca adivinhados, quando a mensagem da fonte não os determina. Antes,
  um número de emprego temporário do Brasil saía como `102453.886` sem dizer que era em
  milhares. No modo `detailed`, `notices` resume `UNIT_MEASURE` e `UNIT_MULT`. (#33)
- **Contrato de saída com forma de cliente:** os testes deixam o `Client` do SDK validar o
  resultado contra o esquema listado e provam que um resultado quebrado entre servidor e
  cliente faz a chamada falhar. (#33)

### Corrigido

- Teste do pacote aceita o formato de `npm pack --json` do npm 12. (#32)

## [1.2.1] — 2026-10-02

### Alterado

- Só empacotamento: a página do npm passa a mostrar o README em inglês. O par em
  português vira `LEIA-ME.md` (o npm empacota todo `README*` da raiz e exibia o
  traduzido); um teste prende o tarball a um único `README.md`. Superfície igual. (#31)

## [1.2.0] — 2026-10-02

### Alterado

- **`search` e `fetch` recusam chave desconhecida** (`@sbissoli/mcp-search` 0.9.0, com
  `z.strictObject`): publicam `additionalProperties: false` e o erro nomeia a chave, em
  vez de descartá-la calado — a mesma classe já fechada nas tools `ilo_*` em 11/09. A
  trava regravou só esses dois esquemas. (#30)
- **Classe do erro na telemetria pelo TIPO da falha, não pela frase** (#24); o 422 da OIT
  é `contrato`, e a mensagem para de mandar repetir (#26); `search`/`fetch` com a classe
  pelo tipo (`@sbissoli/mcp-search` 0.8.0, #27); erro de uso também sai com a classe
  declarada (#28).

### Adicionado

- **Trava da superfície** (`surface.lock.json`): superfície que muda sem subir a versão
  reprova o build e recusa o deploy. (#29)

### Segurança

- `undici` 7.29.1 e `wrangler` 4.145.0 (#25); dependências do grupo minor/patch (#23).

## [1.1.0] — 2026-09-27

### Adicionado

- **Fetch comum do portfólio** (`@sbissoli/mcp-upstream` 0.3.0) em toda chamada à OIT, e
  bloco de proveniência no contrato **v1.1** (`@sbissoli/mcp-provenance` 0.2.0) com
  `retrieval`: idas, tentativas, anomalias superadas e `unstable`; `null` quando a
  resposta não tocou a OIT. O `outputSchema` passa a publicar a forma real de
  `provenance` em vez de `{}`. Timeout e falha de rede viram erro de tool legível. (#22)
- Primeira política de rede, medida contra a API viva em 27/09/2026: 65 s por tentativa
  (acima dos ~61 s em que o gateway da OIT recusa consulta irrestrita com 504), até 3
  tentativas em 5xx, 429 e erro de rede, 70 s no total; 504, 404 e timeout não se
  repetem. (#22)

### Corrigido

- O manifesto do LobeHub passa a ser preso à superfície servida — a ficha estava na 0.5.0
  com o npm na 1.0.0. (#21)

## [1.0.0] — 2026-09-25

Primeira major. A superfície (6 tools, 3 resources, 3 prompts, `outputSchema` e os gates de
contrato de saída) é a da 0.6.0 byte a byte; o número diz que ela passa a ser contrato:
mudança que quebre chamador vira major. Cobre tudo desde a 0.6.1 — a 0.7.0 e a 0.8.0
foram numeradas e nunca publicadas. (#20)

### Alterado

- **A busca casa o INÍCIO de uma palavra, nunca o miolo** (`ilo_search_indicators` e o
  índice de `search`): `LIKE '%termo%'` fazia `formal` casar dentro de `informal`. Os dois
  caminhos (D1 no Worker, memória no stdio) respondem igual; 7 de 22 casos novos falhavam
  no código anterior. (#16)

### Corrigido

- Telemetria: exceção de runtime vira classe `defeito`, não `outro` (#17, #18); a recusa de
  esquema, a ferramenta inexistente e o método inexistente — três respostas HTTP 200 —
  deixam de sumir da contagem (#19).

### Segurança

- zod 4.6.5, agents 0.23.0, wrangler 4.134.0, vitest 5.0.1 e tipos. (#15)

## [0.6.1] — 2026-09-16

### Alterado

- A mecânica do vocabulário sobe para `@sbissoli/mcp-search` 0.5.0. (#14)
- Telemetria grava os métodos de protocolo, como o sih, e ganha id de sessão e nome do
  cliente (blobs 9 e 10), com `DELETE` uniforme.
- Dependências do grupo minor/patch (#13); baseline de produção da 0.6.0, idêntico ao
  stdio byte a byte (#12).

## [0.6.0] — 2026-09-14

### Alterado

- **Contrato de entrada mais estrito** (no `main` desde 11/09, publicado aqui): chave
  desconhecida é RECUSADA nas tools `ilo_*` (`additionalProperties: false`), e
  `REF_AREA` passa a ser exigido no esquema de `ilo_get_data`, não só na prosa — o modelo
  lia o esquema, e a chamada sem área derrubava o gateway da OIT em 504.

### Adicionado

- **A busca fala a língua de quem pergunta:** tabela de vocabulário medida nos 1.212
  dataflows (`wages` → earnings, `informality` → informal, `gender` → sex…), a tradução
  dita na resposta (`vocabulary_notes`) e um `hint` quando a busca dá zero. Pares sem dado
  na OIT (`telework`, `gig work`) seguem em zero de propósito. (#11)
- README com "Questions it answers", a tabela do vocabulário e comparação com Rilostat,
  sdmx1, pandaSDMX, DBnomics e a API crua; `docs/alternatives.md` com os números medidos.
  (#11)
- Telemetria grava a FORMA da chamada (classe do erro e nomes dos parâmetros); rota
  privada do dono, para o uso próprio parar de virar adoção; auditoria semanal do
  mcpscore.

### Corrigido

- `search` e `fetch` gravavam classe e parâmetros vazios na telemetria.

### Segurança

- `sharp` 0.35.4 por override (libheif, alerta high do Dependabot, #8); vitest 5 com vite 8
  como peer explícito; dependências (#2, #5).

## [0.5.0] — 2026-09-03

### Adicionado

- **`search` e `fetch`** — o contrato Deep Research do ChatGPT sobre o catálogo do ILOSTAT.
- Landing indexável, com o produto também em português; `robots.txt`, `sitemap.xml` e
  IndexNow; rota `/.well-known/mcpindex-challenge` para o claim do mcpindex.ai.
- Baselines de superfície (dump normalizado do stdio e de produção).

### Alterado

- Piso de Node sobe para `>=22`; TypeScript 7.0.2; `agents` 0.22.0, zod 4.5.4; Dependabot
  com as Actions agrupadas.

### Corrigido

- `description` do `server.json` dentro dos 100 caracteres do MCP Registry, com gate.

## [0.4.0] — 2026-08-30

### Adicionado

- **mcpscore vira contrato:** catraca contra regressão de qualidade no CI, com piso
  medido para o stdio e para produção.
- `websiteUrl` no handshake, preso ao manifesto.

### Corrigido

- Valida `Origin` (403) e recusa cursor de paginação inválido; `server/discover` anuncia
  todas as revisões atendidas.

### Alterado

- Uma geração só do SDK na árvore e `@types/node` atual; o `ROADMAP.md` passa a ficar
  local, como nos repositórios irmãos.

## [0.3.2] — 2026-08-29

### Adicionado

- Deploy contínuo do Worker, com guarda de versão; ícone declarado (rota própria,
  `serverInfo` e `server.json`).

### Corrigido

- Versão dessincronizada e título da landing, com guarda; uma convenção só para a versão,
  com mecanismo (o hook `version`) e teste.
- O smoke distingue a OIT fora do ar de falha nossa, em vez de morrer com `TypeError`.
- `description` do registro de 100 para 88 caracteres, com folga contra o limite duro.

## [0.3.1] — 2026-08-27

### Adicionado

- O `server.json` declara o caminho de instalação por npm no MCP Registry.
- `publish.yml` publica no npm antes do registro, por trusted publishing (OIDC) (#1).
- Telemetria de tool calls no Analytics Engine (dataset `ilo_mcp_tool_calls`).
- Teste de contrato dos dataflows curados contra o SDMX real, em cron semanal.
- Badge da Smithery nos READMEs, links de diretórios na landing e aviso de não-afiliação
  com a OIT no topo dos READMEs.

## [0.3.0] — 2026-08-19

Primeira versão no npm (`ilo-mcp-server`, `npx`), publicada a partir do commit que tornou
o pacote publicável (`b9b26fc`: `agents` em devDependencies, `mcpName` para o registro,
READMEs com o uso por `npx`).

### Adicionado

- **Resources** estáticas: `ilostat://guide`, `ilostat://reference/key-dataflows` e
  `ilostat://reference/provenance`.
- **Prompts:** `ilo_country_labour_profile`, `ilo_compare_countries` e
  `ilo_indicator_trend`.
- Descrições mais ricas para `ilo_search_indicators` e `ilo_list_dimension_values`;
  `GET /status` com as contagens de resources e prompts; `npm run manifest:lhm`; todo id de
  dataflow citado nas resources e prompts é conferido contra o seed do catálogo.
