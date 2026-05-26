```
<context>
Working directory: /home/edson/Documentos/develop/sql-mcp (empty/new project).
Build a local MCP server exposed over HTTP, running inside a Docker container, that connects to a PostgreSQL database via a DATABASE_URL passed through .env, and exposes a single `query` tool that executes SQL against that database.

Stack: TypeScript + Node.js + @modelcontextprotocol/sdk (StreamableHTTP transport) + Express + pg (node-postgres).
</context>

<docs_lookup>
Before writing code, use the context7 MCP to fetch CURRENT documentation for:
1. `/modelcontextprotocol/typescript-sdk` — focus on `StreamableHTTPServerTransport`, `McpServer`, and `registerTool` with Zod input schemas.
2. `/brianc/node-postgres` — focus on `Pool`, parameterized queries, and connection via connection string.

Use `resolve-library-id` then `query-docs` with the specific question. Base implementation on what the docs return, not on memory.
</docs_lookup>

<deliverables>
Create exactly these files. Nothing else.

1. `package.json` — type: module, scripts: `build`, `start`, `dev`. Deps: `@modelcontextprotocol/sdk`, `express`, `pg`, `zod`, `dotenv`. DevDeps: `typescript`, `tsx`, `@types/node`, `@types/express`, `@types/pg`.
2. `tsconfig.json` — target ES2022, module NodeNext, moduleResolution NodeNext, strict, outDir `dist`, rootDir `src`.
3. `src/server.ts` — entry point. Loads `dotenv`, reads `DATABASE_URL` (fail fast if missing), creates a `pg.Pool`, instantiates `McpServer`, registers the `query` tool, mounts `StreamableHTTPServerTransport` on Express at `POST /mcp` (and `GET /mcp`, `DELETE /mcp` for the session lifecycle), listens on `PORT` (default 3000) binding `0.0.0.0`.
4. `src/tools/query.ts` — exports a function that registers the `query` tool on the server. Input schema (Zod): `{ sql: string, params?: unknown[] }`. Uses parameterized queries via `pool.query(sql, params)`. Returns rows as JSON inside an MCP text content block. On error returns `isError: true` with the Postgres error message — never throw past the tool boundary.
5. `Dockerfile` — multi-stage: builder stage installs deps + runs `tsc`; runtime stage uses `node:22-alpine`, copies `dist` and `node_modules` (prod only), `EXPOSE 3000`, `CMD ["node", "dist/server.js"]`. Run as non-root user.
6. `.dockerignore` — `node_modules`, `dist`, `.env`, `.git`.
7. `.env.example` — `DATABASE_URL=postgres://user:pass@host:5432/dbname` and `PORT=3000`. Do NOT create a real `.env`.
8. `compose.yaml` — service `mcp` building from `.`, ports `3000:3000`, `env_file: .env`. No database service — the DB is external.
9. `README.md` — minimal: build/run commands, how to set `DATABASE_URL`, and how to register the MCP endpoint with a client (`http://localhost:3000/mcp`).

After files are written, run `npm install` and `npm run build` to verify the project compiles. Report the result.
</deliverables>

<constraints>
- The MCP transport MUST be HTTP (StreamableHTTP), not stdio.
- The `query` tool MUST use parameterized queries — concatenating user input into SQL is forbidden.
- Use a single shared `pg.Pool` for the process lifetime. Close it on SIGTERM/SIGINT.
- Validate `DATABASE_URL` at startup; exit with non-zero code and a clear message if missing.
- All tool I/O typed with Zod — no `any`.
- Do NOT add: authentication, rate limiting, query allowlists, read-only mode, logging frameworks, ORMs, migration tools, tests, CI configs, linters, formatters, or any tool beyond `query`. If you think one is needed, stop and ask.
- Do NOT add a Postgres service to `compose.yaml`. The database is external and reached via the URL.
- Keep code minimal and readable. No abstractions beyond what these files require. No comments unless a non-obvious invariant needs one.
</constraints>

<stop_conditions>
- Stop and ask before installing any dependency not listed above.
- Stop and ask before adding any file not in the deliverables list.
- Stop and ask before modifying any file outside the working directory.
- After each file created, output: ✅ <filename>.
- After `npm run build` runs, report exit code and any errors verbatim. Do not attempt to "fix" lint/style warnings — only fix actual compile errors.
</stop_conditions>

<done_when>
- All 9 files exist with the contents specified.
- `npm install` completes with no errors.
- `npm run build` produces `dist/server.js` with exit code 0.
- A summary is printed listing each file created and the build status.
</done_when>
```
