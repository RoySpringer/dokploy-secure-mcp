// SPDX-License-Identifier: Apache-2.0
import { authorizedRoute, projectResponse, type ToolName } from "./secure-policy.js";
export interface SecureConfig {
  url: string;
  token: string;
  serverId?: string;
  allowed: readonly ToolName[];
}
const MAX_BYTES = 5 * 1024 * 1024;
export function makeClient(config: SecureConfig, fetcher: typeof fetch = fetch, redact: (data: unknown) => unknown = x => x) {
  const base = new URL(config.url);
  if (base.protocol !== "https:" || base.username || base.password || base.search || base.hash || (base.pathname !== "/" && base.pathname !== "")) throw new Error("DOKPLOY_URL must be an HTTPS origin");
  if (!config.token || /[\r\n]/.test(config.token)) throw new Error("Invalid API key configuration");
  if (config.serverId !== undefined && !/^[A-Za-z0-9_-]{1,128}$/.test(config.serverId)) throw new Error("Invalid fixed server ID");
  const allowed = Object.freeze([...config.allowed]);
  const token = config.token;
  const serverId = config.serverId;
  return async (name: string, input: unknown) => {
    const route = authorizedRoute(name, allowed, input);
    const url = new URL("/api/" + route, base);
    if (name === "docker-getContainers" && serverId) url.searchParams.set("serverId", serverId);
    const response = await fetcher(url, {
      method: "GET", redirect: "error", signal: AbortSignal.timeout(15000),
      headers: { "x-api-key": token, Accept: "application/json" },
    });
    if (!response.ok || !response.body || !response.headers.get("content-type")?.toLowerCase().includes("application/json")) {
      await response.body?.cancel();
      throw new Error("Inventory request failed");
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BYTES) { await reader.cancel(); throw new Error("Response exceeds limit"); }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const data: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    return projectResponse(name as ToolName, redact(data));
  };
}
