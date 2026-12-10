// SPDX-License-Identifier: Apache-2.0
export const ROUTES = Object.freeze({
  "docker-getContainers": "docker.getContainers",
  "settings-getDokployVersion": "settings.getDokployVersion",
} as const);
export type ToolName = keyof typeof ROUTES;

export function enabledTools(raw?: string): ToolName[] {
  const names = raw === undefined ? Object.keys(ROUTES) : raw.split(",").map(s => s.trim());
  if (!names.length || names.some(n => !Object.hasOwn(ROUTES, n))) {
    throw new Error("Invalid DOKPLOY_ENABLED_TOOLS: only approved version tools are supported");
  }
  return [...new Set(names)] as ToolName[];
}
export function authorizedRoute(name: string, allowed: readonly ToolName[], input: unknown): string {
  if (!Object.hasOwn(ROUTES, name) || !allowed.includes(name as ToolName)) throw new Error("Tool not permitted");
  if (input === null || typeof input !== "object" || Array.isArray(input) || Object.keys(input).length !== 0) throw new Error("Tool arguments not permitted");
  return ROUTES[name as ToolName];
}
const VERSION = /^v?\d+(?:\.\d+){1,3}(?:[-+][A-Za-z0-9][A-Za-z0-9.+_-]{0,80})?$/;
const STATES = new Set(["created", "running", "paused", "restarting", "removing", "exited", "dead"]);
const NAME = /^\/?[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/;
const IMAGE = /^(?:[a-z0-9][a-z0-9.-]*(?::[0-9]{1,5})?\/)?(?:[a-z0-9]+(?:[._-]+[a-z0-9]+)*\/)*[a-z0-9]+(?:[._-]+[a-z0-9]+)*(?::[A-Za-z0-9_][A-Za-z0-9_.-]{0,127})?(?:@sha256:[a-f0-9]{64})?$/;
function text(value: unknown, pattern: RegExp, max: number): string | null {
  return typeof value === "string" && value.length <= max && pattern.test(value) ? value : null;
}
function record(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) throw new Error("Unexpected API response");
  return value as Record<string, unknown>;
}
export function projectResponse(name: ToolName, data: unknown): unknown {
  if (name === "settings-getDokployVersion") {
    const version = text(data, VERSION, 100);
    if (!version) throw new Error("Unexpected version response");
    return { version };
  }
  if (name !== "docker-getContainers" || !Array.isArray(data) || data.length > 10000) throw new Error("Unexpected inventory response");
  return data.map(item => {
    const row = record(item);
    const image = text(row.image, IMAGE, 320);
    const reference = image?.split("@")[0] ?? "";
    const last = reference.split("/").at(-1) ?? "";
    const tag = last.includes(":") ? last.split(":").at(-1) ?? null : null;
    const version = text(tag, VERSION, 100);
    return {
      name: text(row.name, NAME, 129),
      image,
      imageTag: tag,
      version,
      versionSource: version ? "image_tag_unverified" : "unknown",
      referenceDigest: image?.split("@")[1] ?? null,
      state: typeof row.state === "string" && STATES.has(row.state) ? row.state : "unknown",
    };
  });
}
