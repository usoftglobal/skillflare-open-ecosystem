#!/usr/bin/env node
import { createServer } from "node:http";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { BestPriceChartClient } from "./client.js";
import { createBestPriceChartServer, SERVER_NAME, SERVER_VERSION } from "./server.js";

function parseCliArgs(argv: string[]): { transport: "stdio" | "http"; port: number; host: string } {
  let transport: "stdio" | "http" = "stdio";
  let port = Number(process.env.PORT) || 3000;
  let host = process.env.HOST || "127.0.0.1";

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--http" || arg === "--transport=http") {
      transport = "http";
    } else if (arg === "--transport" && argv[i + 1]) {
      transport = argv[++i] === "http" ? "http" : "stdio";
    } else if (arg.startsWith("--port=")) {
      port = Number(arg.slice("--port=".length)) || port;
    } else if (arg === "--port" && argv[i + 1]) {
      port = Number(argv[++i]) || port;
    } else if (arg.startsWith("--host=")) {
      host = arg.slice("--host=".length) || host;
    } else if (arg === "--host" && argv[i + 1]) {
      host = argv[++i] || host;
    }
  }
  return { transport, port, host };
}

async function runStdio(): Promise<void> {
  const server = createBestPriceChartServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

async function runHttp(host: string, port: number): Promise<void> {
  const sharedClient = new BestPriceChartClient();
  const httpServer = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
    if (url.pathname === "/health" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "ok", server: SERVER_NAME, version: SERVER_VERSION }));
      return;
    }
    if (url.pathname !== "/mcp") {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Not found. Use POST /mcp for MCP requests or GET /health." }));
      return;
    }

    const server = createBestPriceChartServer(sharedClient);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });
    res.on("close", () => {
      void transport.close();
      void server.close();
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res);
    } catch (err) {
      if (!res.headersSent) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            jsonrpc: "2.0",
            error: { code: -32603, message: err instanceof Error ? err.message : "Internal error" },
            id: null,
          })
        );
      }
    }
  });

  await new Promise<void>((resolve) => {
    httpServer.listen(port, host, () => {
      process.stderr.write(`${SERVER_NAME} v${SERVER_VERSION} listening on http://${host}:${port}/mcp\n`);
      resolve();
    });
  });
}

async function main(): Promise<void> {
  const { transport, port, host } = parseCliArgs(process.argv.slice(2));
  if (transport === "http") {
    await runHttp(host, port);
  } else {
    await runStdio();
  }
}

main().catch((err) => {
  process.stderr.write(`Fatal error in ${SERVER_NAME}: ${err instanceof Error ? err.stack : String(err)}\n`);
  process.exit(1);
});
