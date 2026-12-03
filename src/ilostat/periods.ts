/**
 * Período × edição do dataflow: o valor de um período que ainda não tinha
 * TERMINADO na data da edição (`data_vintage`, LAST_UPDATE da OIT) não pode ser
 * uma observação — é estimativa do ano corrente ou projeção.
 *
 * Por que existe (sonda de 02/12/2026): `ilo_get_data` com `last_n_observations: 1`
 * sobre `DF_UNE_2EAP_SEX_AGE_RT` (estimativas modeladas, edição 2025-12-02)
 * devolvia o Brasil em 2027 — desemprego de 4,3% — sem nenhuma marca. A OIT só
 * põe `OBS_STATUS = R` ("Real value") no último ano observado; os anos seguintes
 * vêm sem status algum, então quem lê a linha toma a projeção por dado. Medido na
 * mensagem crua (BRA, 2024–2027): 2024 com R, 2025–2027 sem atributo.
 *
 * A regra não depende do id do dataflow (`_2`): vale para qualquer série cujo
 * período termine depois da edição. Falso negativo possível (a OIT republicar o
 * dataflow sem reestimar move o LAST_UPDATE para frente); falso positivo não.
 */

/** Último dia do período SDMX (`2027`, `2026-Q3`, `2026-M09`, `2026-09`, `2026-S1`), ou null. */
export function periodEnd(period: string): string | null {
  const ano = /^(\d{4})$/.exec(period);
  if (ano) return `${ano[1]}-12-31`;
  const tri = /^(\d{4})-Q([1-4])$/.exec(period);
  if (tri) return fimDoMes(Number(tri[1]), Number(tri[2]) * 3);
  const sem = /^(\d{4})-S([12])$/.exec(period);
  if (sem) return fimDoMes(Number(sem[1]), Number(sem[2]) * 6);
  const mes = /^(\d{4})-M?(\d{2})$/.exec(period);
  if (mes && Number(mes[2]) >= 1 && Number(mes[2]) <= 12) return fimDoMes(Number(mes[1]), Number(mes[2]));
  return null;
}

function fimDoMes(ano: number, mes: number): string {
  // Dia 0 do mês seguinte = último dia deste (UTC, sem fuso).
  return new Date(Date.UTC(ano, mes, 0)).toISOString().slice(0, 10);
}

/** O período terminou DEPOIS da edição? Sem edição ou período ilegível: false (não se afirma). */
export function periodAfterRelease(period: string | null | undefined, dataVintage: string | null): boolean {
  if (!period || !dataVintage) return false;
  const fim = periodEnd(period);
  return fim !== null && fim > dataVintage;
}
