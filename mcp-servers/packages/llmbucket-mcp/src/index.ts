#!/usr/bin/env node
import { createServer } from "node:http";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { LlmBucketClient } from "./client.js";
import { createLlmBucketServer, SERVER_NAME, SERVER_VERSION } from "./server.js";

function parseArgs(argv: string[]): { transport: "stdio" | "http"; port: number; host: string } {
  let transport: "stdio" | "http" = "stdio";
  let port = Number(process.env.PORT) || 3004;
  let host = process.env.HOST || "127.0.0.1";
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--http" || arg === "--transport=http") transport = "http";
    else if (arg === "--transport" && argv[i + 1]) transport = argv[++i] === "http" ? "http" : "stdio";
    else if (arg.startsWith("--port=")) port = Number(arg.slice(7)) || port;
    else if (arg === "--port" && argv[i + 1]) port = Number(argv[++i]) || port;
    else if (arg.startsWith("--host=")) host = arg.slice(7) || host;
    else if (arg === "--host" && argv[i + 1]) host = argv[++i] || host;
  }
  return { transport, port, host };
}

async function main(): Promise<void> {
  const { transport, port, host } = parseArgs(process.argv.slice(2));
  if (transport === "stdio") {
    const server = createLlmBucketServer();
    await server.connect(new StdioServerTransport());
    return;
  }
  const sharedClient = new LlmBucketClient();
  const httpServer = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
    if (url.pathname === "/health" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "ok", server: SERVER_NAME, version: SERVER_VERSION }));
      return;
    }
    if (url.pathname !== "/mcp") {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Use POST /mcp or GET /health" }));
      return;
    }
    const server = createLlmBucketServer(sharedClient);
    const t = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on("close", () => {
      void t.close();
      void server.close();
    });
    await server.connect(t);
    await t.handleRequest(req, res);
  });
  httpServer.listen(port, host, () => {
    process.stderr.write(`${SERVER_NAME} v${SERVER_VERSION} listening on http://${host}:${port}/mcp\n`);
  });
}

main().catch((err) => {
  process.stderr.write(`${SERVER_NAME} fatal: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
