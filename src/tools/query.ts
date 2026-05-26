import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Pool } from "pg";

const inputSchema = {
  sql: z.string().min(1).describe("SQL statement to execute. Use $1, $2, ... for parameters."),
  params: z.array(z.unknown()).optional().describe("Positional parameters bound to the SQL placeholders."),
};

export function registerQueryTool(server: McpServer, pool: Pool): void {
  server.registerTool(
    "query",
    {
      description: "Execute a parameterized SQL query against the configured PostgreSQL database and return the resulting rows.",
      inputSchema,
    },
    async ({ sql, params }) => {
      const startedAt = Date.now();
      const oneLineSql = sql.replace(/\s+/g, " ").trim();
      console.log(
        `[query] ▶ sql="${oneLineSql}" params=${JSON.stringify(params ?? [])}`,
      );
      try {
        const result = await pool.query(sql, params as unknown[] | undefined);
        const durationMs = Date.now() - startedAt;
        console.log(
          `[query] ✓ ${result.command} rows=${result.rowCount} in ${durationMs}ms`,
        );
        const preview = result.rows.slice(0, 5);
        if (preview.length > 0) {
          console.log("[query] preview:", JSON.stringify(preview, null, 2));
          if ((result.rowCount ?? 0) > preview.length) {
            console.log(
              `[query] ...truncated (${(result.rowCount ?? 0) - preview.length} more rows)`,
            );
          }
        }
        const payload = {
          command: result.command,
          rowCount: result.rowCount,
          rows: result.rows,
        };
        return {
          content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
        };
      } catch (err) {
        const durationMs = Date.now() - startedAt;
        const message = err instanceof Error ? err.message : String(err);
        console.error(`[query] ✗ failed in ${durationMs}ms: ${message}`);
        return {
          isError: true,
          content: [{ type: "text", text: `Query failed: ${message}` }],
        };
      }
    },
  );
}
