/**
 * Avaliação de respostas (camada 4b): uma pergunta por tool (e uma a mais para a projeção modelada),
 * feita a um modelo real pelo `claude -p` contra a produção, julgada pelos fatos que a resposta final
 * tem de trazer (e não pode trazer) — o executor é o `@sbissoli/mcp-evals/answers`
 * (`npm run eval:answers`, na assinatura do Claude).
 *
 * Todo fato foi lido na fonte em 02/12/2026 (os mesmos valores que a tabela de casos de
 * `tests/support/tool-cases.ts` confere). As perguntas pedem códigos, ids e valores que um modelo não
 * sabe de memória, para que a tool tenha de ser chamada. A OIT revisa valores e reedita as estimativas
 * modeladas: pergunta que reprovar por número deve ser conferida na fonte antes de virar defeito.
 */

import type { AnswerQuestion } from "@sbissoli/mcp-evals/answers";

export type { AnswerQuestion };

export const ANSWER_QUESTIONS: AnswerQuestion[] = [
  {
    id: "a-search_indicators",
    tool: "ilo_search_indicators",
    alsoOk: ["search"],
    question: "What is the ILOSTAT dataflow id of the indicator \"Unemployment rate by sex, age and marital status\"?",
    mustMatch: [/DF_UNE_DEAP_SEX_AGE_MTS_RT/],
  },
  {
    id: "a-get_indicator_metadata",
    tool: "ilo_get_indicator_metadata",
    alsoOk: ["fetch"],
    question:
      "List the dimensions of the ILOSTAT dataflow DF_UNE_DEAP_SEX_AGE_RT in SDMX key order, with the codelist each one uses.",
    mustMatch: [/REF_AREA/, /CL_AREA/, /\bMEASURE\b/, /CL_MEASURE/, /CL_SEX/, /CL_AGE/],
  },
  {
    id: "a-list_dimension_values",
    tool: "ilo_list_dimension_values",
    question:
      "In the AGE codelist of the ILOSTAT dataflow DF_UNE_DEAP_SEX_AGE_RT, what are the exact codes of the 15-29 youth band and of the 25-54 aggregate band?",
    mustMatch: [/AGE_YTHBANDS_Y15-29/, /AGE_AGGREGATE_Y25-54/],
  },
  {
    id: "a-get_data",
    tool: "ilo_get_data",
    question:
      "According to ILOSTAT (dataflow DF_UNE_DEAP_SEX_AGE_RT), what was Brazil's unemployment rate for the population aged 15+ (both sexes) in 2017, and from which national survey does it come?",
    mustMatch: [/12[.,]79|12[.,]8\b/, /Cont[íi]nua|PNAD/i],
  },
  {
    id: "a-get_data-projecao",
    tool: "ilo_get_data",
    question:
      "What is the ILO modelled estimate of Brazil's unemployment rate (15+, both sexes) for 2027, and is that an observed value?",
    mustMatch: [/5[.,]2\d?\b/, /project|not (an )?observ|forecast|had not ended/i],
  },
  {
    id: "a-search",
    tool: "search",
    alsoOk: ["ilo_search_indicators"],
    question:
      "Use the ILO server's search tool (search) to look for documents about youth unemployment, and give me the id and the title of the first result.",
    mustMatch: [/ind:DF_UNE_3EAP_SEX_AGE_DSB_RT/, /Youth unemployment rate by sex, age and disability status/i],
  },
  {
    id: "a-fetch",
    tool: "fetch",
    alsoOk: ["ilo_get_indicator_metadata"],
    question:
      "Open the document with id ind:DF_UNE_DEAP_SEX_AGE_RT (with the fetch tool): what topic is it filed under, and what is its data explorer URL?",
    mustMatch: [/Unemployment and labour underutilization/i, /rplumber\.ilo\.org\/dataexplorer\/\?lang=en&id=UNE_DEAP_SEX_AGE_RT_A/],
  },
];
