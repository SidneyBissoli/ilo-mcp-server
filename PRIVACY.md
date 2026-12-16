# Privacy Policy — ilo-mcp-server

**Effective date:** 2026-12-15 · **Service:** `https://ilo.sidneybissoli.com` (remote MCP server)

This service provides read-only access to public labour statistics from ILOSTAT
(International Labour Organization). It requires no account, no login, and no
API key.

## What we collect

- **Nothing that identifies you.** The server does not log query content, the
  values of tool parameters, request bodies, or any user data.
- **Aggregate usage metrics:** event type (request, tool call, tool error,
  rate-limited), tool or route name, and daily counts. These aggregates contain
  no IP addresses and no query content, and are publicly visible at `/metrics`.
- **Per-call telemetry:** for each call we record the tool name, the outcome
  (and error class), the names of the parameters used (never their values), the
  country and the network organisation of the request as reported by Cloudflare,
  and how many requests to the ILO it took. No IP address and no query content
  are recorded.
- **MCP session id and client name:** on each `initialize` the server issues
  a random session id (UUID v4) and the client echoes it on later requests. It
  is kept only in the usage telemetry, to link the messages of one handshake; it
  is not stored anywhere else and identifies neither a person nor a device. The name of the client software declared in the handshake
  (`clientInfo.name`, normalised) is recorded on the handshake line only.
- **Rate limiting** uses the client IP in ephemeral in-process memory only
  (token bucket). It is never persisted or logged by the application.

## Infrastructure

The service runs on Cloudflare Workers. Cloudflare, as hosting provider, may
process connection metadata (including IP addresses) per its own
[privacy policy](https://www.cloudflare.com/privacypolicy/).

## Upstream requests

Your queries are translated into requests to the public ILOSTAT SDMX API
(`sdmx.ilo.org`). No user-identifying information is forwarded upstream.

## Data license

Statistical data returned by this service comes from ILOSTAT and is licensed
CC BY 4.0. Every response carries a provenance block (source URL, data vintage,
retrieval date, license). This service is not endorsed by the ILO.

## Contact

Sidney da Silva Pereira Bissoli — sbissoli76@gmail.com
