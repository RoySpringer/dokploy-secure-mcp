// SPDX-License-Identifier: Apache-2.0
// Upstream HTTP transport has no authentication boundary. Disable it in v0.1.
export async function main(): Promise<never> {
  throw new Error("HTTP/SSE transport disabled in secure version; use isolated stdio");
}
if (import.meta.url === "file://" + process.argv[1]) {
  process.stderr.write("HTTP/SSE transport disabled\n");
  process.exitCode = 1;
}
