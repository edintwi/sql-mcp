import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import "dotenv/config";
import express, { type Request, type Response } from "express";
import pg from "pg";
import { registerQueryTool } from "./tools/query.js";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error(
    "DATABASE_URL is required. Set it in the environment or .env file.",
  );
  process.exit(1);
}

const port = Number(process.env.PORT ?? 3000);
const apiUrl = process.env.API_URL ?? `http://localhost:${port}/mcp`;

const pool = new pg.Pool({ connectionString: databaseUrl });

function buildServer(): McpServer {
  const server = new McpServer({ name: "sql-mcp", version: "0.1.0" });
  registerQueryTool(server, pool);
  return server;
}

const app = express();
app.use(express.json({ limit: "4mb" }));

app.use((req, res, next) => {
  const startedAt = Date.now();
  const reqId = Math.random().toString(36).slice(2, 8);
  const method = (req.body && typeof req.body === "object" && "method" in req.body)
    ? (req.body as { method?: string }).method
    : undefined;
  console.log(
    `[http ${reqId}] ▶ ${req.method} ${req.originalUrl}${method ? ` rpc=${method}` : ""} from ${req.ip}`,
  );
  res.on("finish", () => {
    console.log(
      `[http ${reqId}] ✓ ${res.statusCode} in ${Date.now() - startedAt}ms`,
    );
  });
  res.on("close", () => {
    if (!res.writableEnded) {
      console.log(
        `[http ${reqId}] ⚠ closed before finish in ${Date.now() - startedAt}ms`,
      );
    }
  });
  next();
});

app.post("/mcp", async (req: Request, res: Response) => {
  const server = buildServer();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  });
  res.on("close", () => {
    void transport.close();
    void server.close();
  });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error("Error handling MCP request:", err);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: "2.0",
        error: { code: -32603, message: "Internal server error" },
        id: null,
      });
    }
  }
});

const methodNotAllowed = (_req: Request, res: Response): void => {
  res.status(405).json({
    jsonrpc: "2.0",
    error: { code: -32000, message: "Method not allowed (stateless mode)." },
    id: null,
  });
};
app.get("/mcp", methodNotAllowed);
app.delete("/mcp", methodNotAllowed);

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

const httpServer = app.listen(port, "0.0.0.0", () => {
  console.log(`sql-mcp listening on ${apiUrl}`);
});

async function shutdown(signal: string): Promise<void> {
  console.log(`Received ${signal}, shutting down...`);
  httpServer.close();
  await pool.end();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
