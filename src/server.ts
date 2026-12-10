// SPDX-License-Identifier: Apache-2.0
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { enabledTools } from "./secure-policy.js";
import { makeClient } from "./secure-client.js";
import { DEFAULT_REDACTED_FIELDS, redactSensitive } from "./utils/redactSensitive.js";
import { ResponseFormatter } from "./utils/responseFormatter.js";

export function createServer() {
  const allowed = enabledTools(process.env.DOKPLOY_ENABLED_TOOLS);
  const fields = [...new Set([...DEFAULT_REDACTED_FIELDS, ...(process.env.DOKPLOY_REDACT_FIELDS ?? "").split(",").map(x => x.trim()).filter(Boolean)])];
  const serverId = process.env.DOKPLOY_SERVER_ID;
  const call = makeClient({
    url: process.env.DOKPLOY_URL ?? "",
    token: process.env.DOKPLOY_API_KEY ?? "",
    ...(serverId === undefined ? {} : { serverId }),
    allowed,
  }, fetch, data => redactSensitive(data, fields));
  const server = new Server({ name: "dokploy-secure-mcp", version: "0.1.0" }, { capabilities: { tools: {} } });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: allowed.map(name => ({
      name,
      description: name === "docker-getContainers" ? "List version metadata for containers on the configured Docker host. Image tags are not verified application versions." : "Read the installed Dokploy version.",
      inputSchema: { type: "object" as const, properties: {}, additionalProperties: false, $schema: "https://json-schema.org/draft/2020-12/schema" },
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    })),
  }));
  server.setRequestHandler(CallToolRequestSchema, async request => {
    try { return ResponseFormatter.success("Version inventory retrieved", await call(request.params.name, request.params.arguments ?? {})); }
    catch { return ResponseFormatter.error("Version inventory request failed"); }
  });
  return server;
}
