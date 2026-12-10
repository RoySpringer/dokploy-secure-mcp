# Dokploy Secure MCP (v0.1.0 preview)

Unofficial security-focused version-inventory fork of [Dokploy MCP](https://github.com/Dokploy/mcp), based on upstream 0.30.7. Licensed under Apache-2.0, retaining upstream copyright, notices and history.

## Security model

- Only two fixed HTTPS GET routes are reachable. Exact case-sensitive tool allowlist; both enabled when unset; empty, wildcard and unknown entries fail closed. Discovery and direct calls enforce the same policy.
- Mandatory upstream redaction, then validated output projection. No raw API data, logs, status messages, environment, commands, labels, ports or server identifiers are returned. Generic error results do not echo server errors.
- No arbitrary server selection or query parameters. Optional fixed DOKPLOY_SERVER_ID at startup; use separate isolated instances for other hosts.
- No redirects, 15-second timeout, 5 MiB response limit; HTTPS with certificate validation required.
- HTTP/SSE disabled; stdio only. Keep the token outside agent reach. Agents with unrestricted shell access under the same OS identity can potentially inspect credentials; use an isolated launcher and separate OS identity.
- Container/image names are still infrastructure metadata. Do not encode secrets in names or tags; syntactically valid secrets cannot always be recognized. Private repository names may require aliasing before cloud AI use.
- Upstream Dokploy can grant restart permissions under docker.read; verify your release and use the smallest available API role. Do not rely on MCP annotations.

## Configuration

Inject credentials through a trusted secret manager or launcher. Never commit a real key.

```dotenv
DOKPLOY_URL=https://dokploy.example.invalid
DOKPLOY_API_KEY=replace-locally-with-a-restricted-key
DOKPLOY_ENABLED_TOOLS=docker-getContainers,settings-getDokployVersion
# DOKPLOY_SERVER_ID=optional-fixed-server-id
# DOKPLOY_REDACT_FIELDS=optional,extra,field,suffixes
```

All supported tools are inherently read-only. Upstream tag presets, read-only-disable and redaction-disable settings cannot expand permissions. Custom headers and upstream retry/timeout options are not supported by this preview.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm run build
node --test secure-tests/policy.mjs secure-tests/mcp.mjs
node build/index.js
```

Use node build/index.js as an isolated MCP stdio command. Do not publish under the official upstream npm name.

## Inventory limitations

The endpoint includes stopped containers, can omit Dokploy-managed names, and may return an empty array after an internal error. Empty inventory does not prove that no containers exist. The separate Dokploy version tool reads its application version. Image tags are unverified hints; latest, non-version tags, and digest-only images yield unknown version. referenceDigest is a reference digest, not a verified runtime image ID. No registry lookups or deployment tools included.

## Release status

Preview only; not production-ready or a guarantee of zero leakage. Six policy/client tests passed on the locally prepared prototype. The complete upstream build and SDK integration test must be run against this branch. Existing upstream tests for unrestricted tool exposure may require adaptation. Before deploying, review dependencies and run a nonproduction smoke test including denied calls, malformed responses, and logs. Review upstream changes manually; never automatically merge them.

Upstream documentation and history are available at [Dokploy MCP](https://github.com/Dokploy/mcp). This fork is not affiliated with Dokploy.
