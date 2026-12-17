/**
 * The Claude Connectors Directory reads each tool's display title from
 * `annotations.title` (directory policy, item 5E) and lists a tool that only has
 * its own `title` as "Missing title annotation". The shared piece
 * (`@sbissoli/mcp-surface/anotacoes`) mirrors one into the other; this test
 * proves it over a client-shaped `tools/list`, search/fetch included.
 */
import { toolsSemTituloNasAnotacoes } from "@sbissoli/mcp-surface/anotacoes";
import { conectarComoCliente } from "@sbissoli/mcp-surface/cliente";
import { describe, expect, it } from "vitest";

import { buildServer } from "../src/server.js";

describe("annotations.title", () => {
  it("every tool repeats its title in annotations.title", async () => {
    const cliente = await conectarComoCliente(buildServer({}));
    try {
      const { tools } = await cliente.listTools();
      expect(tools.length).toBeGreaterThan(0);
      expect(toolsSemTituloNasAnotacoes(tools)).toEqual([]);
    } finally {
      await cliente.close();
    }
  });
});
