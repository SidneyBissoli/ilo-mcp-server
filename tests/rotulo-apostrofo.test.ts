import { describe, expect, it } from "vitest";
import { cleanCodeLabel, cleanCodelist, parseCodelistMessage } from "../src/ilostat/structure.js";

// Rótulos REAIS de CL_AGE (sdmx.ilo.org, 02/12/2026): apóstrofo de planilha antes do dígito.
describe("apóstrofo de planilha nos rótulos da OIT", () => {
  it.each([
    ["'0-14", "0-14"],
    ["'5-9", "5-9"],
    ["15-24", "15-24"],
    ["'Total' as written", "'Total' as written"], // apóstrofo sem dígito depois: fica
    ["Youth and adults", "Youth and adults"],
  ])("%s → %s", (antes, depois) => expect(cleanCodeLabel(antes)).toBe(depois));

  it("null continua null", () => expect(cleanCodeLabel(null)).toBeNull());

  it("vale ao ler a codelist da OIT e ao reler uma já gravada no cache", () => {
    const msg = {
      data: {
        codelists: [
          {
            id: "CL_AGE",
            agencyID: "ILO",
            version: "1.0",
            codes: [
              { id: "AGE_CLDVERSION_Y00-14", name: "'0-14" },
              { id: "AGE_YTHADULT", name: "Youth and adults" },
            ],
          },
        ],
      },
    };
    const [cl] = parseCodelistMessage(msg);
    expect(cl!.codes.map((c) => c.name)).toEqual(["0-14", "Youth and adults"]);
    const doCache = { ...cl!, codes: [{ id: "AGE_CLDVERSION_Y00-04", name: "'0-4" }] };
    expect(cleanCodelist(doCache).codes[0]!.name).toBe("0-4");
  });
});
