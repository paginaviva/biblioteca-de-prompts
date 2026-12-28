# User manual for AI agents — MCP and REST API

| Field | Value |
|---|---|
| Version | 1.3 |
| Date | 2026-12-27 |
| Status | Current (reviewed against repository code at commit `7ae35f1` and production checks on 2026-12-27) |
| Scope | Biblioteca de Prompts / Prompt Library (`paginaviva/prompt-library`), deployed version `2.1.1` (tag `v2.1.1`) |
| Purpose | Guide an AI agent in the operational use of the MCP server at `/api/mcp` and the REST API |
| Sources | Repository code at tag `v2.1.1` (commit `7ae35f1`), production checks on 2026-12-27 and referenced public documentation |

## Central idea

Operational manual for an AI agent to use the Biblioteca de Prompts MCP server at `/api/mcp` (JSON-RPC 2.0 over Streamable HTTP) and the project's REST API. It covers authentication, protocol, the six MCP tools, the REST route catalogue, permissions, errors and limits; expanded details are in the referenced documentation.

## Key points

- **MCP authentication:** `Authorization: Bearer <token>` and `X-MCP-Email: <linked email>`. The token is created only for an active administrator account, stored as a SHA-256 hash, and every request requires an enabled, non-revoked token, matching email, active account and active `mcpAccess`.
- **REST authentication:** protected routes require a NextAuth session; without a session they return `401` and with `restApiAccess = false` they return `403`. `/api/auth/*`, `/api/version` and `/api/mcp` are public; `/api/mcp/admin/*` remains behind a session and the administrator role.
- **Observed MCP protocol:** `initialize` returns `200` with `text/event-stream`, configurable `serverInfo.name` (`prompt-library` by default) and version `2.1.1`, without `Mcp-Session-Id`; then `notifications/initialized` is sent (`202` with no body). Tools are invoked with `POST /api/mcp`; `GET` with valid headers returned `405` with `application/json`, and the route also declares `DELETE` (not verified in production).
- **Tool result:** observed responses carry `result.content[0].text` containing serialized JSON; `result.structuredContent` was not observed in this implementation. `result.isError: true` or a JSON-RPC error indicates rejection; validate by code or case-insensitive substring.
- **Data and limits:** own prompts and other users' shared prompts can be read; only the owner can modify or delete. `get_prompt` does not change `usageCount` or `lastUsedAt`. `update_prompt` requires `expectedVersion`; in `2.1.1` it preserves omitted N:M relations and clears them with an empty array or `categoryId: null`. MCP limit: 80 requests per minute and 300 per 5 minutes per token and IP address; stop on `429`.

## MCP protocol and authentication

- **Endpoint:** `POST {APP_URL}/api/mcp` with `Content-Type: application/json` and `Accept: application/json, text/event-stream`.
- **Session:** no cookies or session are used; each request authenticates with `Authorization` and `X-MCP-Email`. Email matching is case-insensitive.
- **SSE responses:** group events by blank lines, concatenate each event's `data:` lines and select the JSON whose `id` matches the request; discard progress notifications. If the server returns `Mcp-Session-Id`, send it on subsequent requests.
- **Sequence:** `initialize` (`params`: `protocolVersion`, `capabilities`, `clientInfo`) → `notifications/initialized` without `id` → `tools/list` → `tools/call`. On a session error, repeat `initialize` and `notifications/initialized` once; stop if it persists.
- **MCP HTTP errors:** `401 {"error":"Unauthorized"}` for missing or invalid credentials; `429 {"error":"Too many requests"}` for rate limiting; `503 {"error":"Service unavailable"}` if the rate-limit store fails; `405` on `GET` with valid headers. Tool errors arrive as `result.isError: true` with messages such as `Invalid input`, `Invalid taxonomy value`, `Prompt not found`, `Version conflict`, `Forbidden` or `Internal error`.
- **Configurable limits:** `MCP_RATE_LIMIT_WINDOW_1_SECONDS` (60), `MCP_RATE_LIMIT_MAX_1` (80), `MCP_RATE_LIMIT_WINDOW_2_SECONDS` (300), `MCP_RATE_LIMIT_MAX_2` (300) and `MCP_SERVER_NAME` (`prompt-library`). The IP address is taken from the first `x-forwarded-for` value, then `x-real-ip`, or `unknown`.
- **Audit and statistics:** each call records an audit entry (`tool`, `userId`, `tokenId`, `promptId`, `success`, `errorCode`) and per-user, per-tool statistics, without storing the token or prompt content.

## MCP tools

Use only arguments declared by `tools/list`; `type`, `status`, `language` and relation values must exist in the catalogues.

| Tool | Arguments and rules | Result |
|---|---|---|
| `create_prompt` | Required: `title` (1-300), `body` (1-100000), `type` (from catalogue). Optional: `description` (≤5000), `prePrompt` and `manualDeUso` (≤100000), `status` (default `DRAFT`), `language` (default `es`), `isFavorite` (`false`), `isShared`, `version` (integer ≥1, default 1), `changelog` and `notes` (≤10000), `categoryId` or `categoryIds`, `tagIds`, `platformIds`, `modelHintIds`, `useCaseIds`, `clientProjectIds` (arrays of up to 100 identifiers). `type` and `status` are stored as uppercase slugs and `language` as lowercase; child categories also add their parent category. | Returns the full prompt detail, `version: 1`, `usageCount: 0`, `lastUsedAt: null`, `readOnly: false`. |
| `search_prompts` | `query` (≤200; AND words across title, description, body, prePrompt, manualDeUso and taxonomy names), filters `type`, `status`, `language`, `categoryIds`, `tagIds`, `platformIds`, `modelHintIds`, `useCaseIds`, `clientProjectIds`, `isFavorite`, `isShared`; `limit` 1-100 (default 20), `offset` ≥0 (default 0). | Returns `items`, `total`, `limit`, `offset`; each item is a summary with `id`, `title`, `description`, `type`, `status`, `language`, `isFavorite`, `isShared`, `version`, `usageCount`, `lastUsedAt`, `createdAt`, `updatedAt`, `readOnly` and taxonomy names. Includes own and other users' shared prompts; ordered by `updatedAt` descending. |
| `get_prompt` | `id` (1-100). Allows own and other users' shared prompts. | Returns the full detail (`body`, `prePrompt`, `manualDeUso`, control fields, relations and `readOnly`). Does not increment `usageCount` or update `lastUsedAt`. |
| `update_prompt` | Required: `id` and `expectedVersion` (integer ≥1). Optional fields: all editable `create_prompt` fields (`title`, `description`, `body`, `prePrompt`, `manualDeUso`, `type`, `status`, `language`, `isFavorite`, `isShared`, `version`, `changelog`, `notes`, `categoryId`, `categoryIds`, `tagIds`, `platformIds`, `modelHintIds`, `useCaseIds`, `clientProjectIds`). Owner only. If `expectedVersion` does not match it returns a conflict; if `version` is omitted it increments by 1. Omitted N:M groups are preserved; an empty array or `categoryId: null` clears them. | Returns the updated detail; version errors do not modify the prompt. |
| `delete_prompt` | `id`. Owner only; direct deletion of a single prompt. | Returns `{ "deleted": true, "id": "<id>" }`. A missing or foreign identifier returns the generic `Prompt not found` error. |
| `list_taxonomies` | No arguments. | Returns `types`, `statuses`, `languages`, `categories`, `tags`, `platforms`, `modelHints`, `useCases` and `clientProjects`. Each item has at least `id`, `name` and `slug`; `categories` adds `parentId`; entities other than `tags` add `sortOrder`; non-empty entities add `createdAt` and `updatedAt`. An empty catalogue is valid. |

## REST API

All routes under `/api` require a session except those marked public. Usual validation errors are `400` with `{ "error", "details" }`; foreign or nonexistent resources return a generic `404`. CRUD catalogues allow `GET` to any authenticated user and only administrators may use `POST`, `PUT` and `DELETE`.

| Area | Routes and methods | Behaviour |
|---|---|---|
| Authentication | `GET,POST /api/auth/[...nextauth]` · `POST /api/auth/register` | NextAuth credentials (JWT, `/auth/signin` page, `/auth/error` error page). Public registration with `name` (≥2), valid `email` and `password` (≥6); creates the `user` role. Lockout after 5 failed attempts for 15 minutes per account and per IP. |
| Prompts | `GET,POST /api/prompts` | Authenticated `GET`: own prompts only; query filters `search`, `categoryId`/`categoryIds`, `platform`/`platformIds`, `tagIds`, `clientProjectIds`, `useCaseIds`, `status`, `language`, `isFavorite=true`; AND word search; returns `{ items, total }` ordered by `updatedAt` descending, without pagination. `POST` creates an own prompt (same schema as MCP plus legacy `platform`, `modelHint`, `useCase`, `clientOrProject` fields) and returns `201 { data, success }`. |
| Individual prompt | `GET,PUT,DELETE /api/prompts/[id]` | `GET` allows own and other users' shared prompts. `PUT` is owner-only partial update without `expectedVersion`; preserves omitted N:M relations and clears them with an empty array or `categoryId: null`; `version` changes only if sent. `DELETE` is owner-only. |
| Usage and favourite | `PATCH /api/prompts/[id]/usage` · `PATCH /api/prompts/[id]/favorite` | `usage` allows own and other users' shared prompts; increments `usageCount` and updates `lastUsedAt`; returns `404` when not allowed. `favorite` is owner-only, receives `{ "isFavorite": boolean }` and does not replace N:M relations. |
| Shared | `GET /api/shared/prompts` | Lists prompts shared by other users, excluding the caller's own; supports `search` with AND words; returns `{ items, total }`. |
| Categories and tags | `GET,POST /api/categories` · `PUT,DELETE /api/categories/[id]` · `GET,POST /api/tags` · `PUT,DELETE /api/tags/[id]` | Categories: `GET` returns the tree with `parent`, `children` and the user's prompt count; `POST` accepts `name`, `slug`, `parentId` and `sortOrder` with a maximum of two levels; `PUT` accepts the same optional fields and nullable `parentId`; missing parents, grandchildren and self-parenting are rejected. Tags: `POST` accepts `name` and `slug`; `PUT` accepts optional `name` and `slug`. `DELETE` removes the entity and its associations; deleting a parent category also deletes its children; prompts are not deleted. |
| Catalogues | `/api/types`, `/api/statuses`, `/api/languages` (and `/[id]`) | `GET` supports `search` by name. `POST` accepts `name`, `slug` and `sortOrder`; slug is normalised and a duplicate returns `409`. `PUT` and `DELETE` are administrator-only. Deleting a catalogue value does not change existing prompt values. |
| N:M entities | `/api/platforms`, `/api/client-projects`, `/api/use-cases`, `/api/model-hints` (and `/[id]`) | `GET` supports `search` by name. `POST` only accepts `name`; the slug is derived from the name and a duplicate returns `409`. `PUT` accepts `name`, `slug` and `sortOrder`; `DELETE` removes associations and keeps prompts. |
| Users | `GET,POST,PUT /api/users` · `PATCH,DELETE /api/users/[id]` | Administrator only. `GET` lists; `POST` creates with `name`, `email`, `password` (≥6), `role`, `mcpAccess` and `restApiAccess`; `PUT` updates by `id`, enforces last-active-administrator protection, forbids disabling the administrator's own REST access and revokes sessions when role, REST access or password changes. `PATCH` activates or deactivates users; `DELETE` removes the account and its prompts in a transaction; self-deactivation, self-deletion and leaving no active administrator are forbidden. |
| Account | `GET,PATCH /api/user/preferences` · `PATCH /api/user/profile` · `PATCH /api/user/password` | Preferences: `cards`/`list`/`most-used` mode, `en-GB`/`es-ES`/`null` language and `uiPreferences` (theme, accent colour, filter order, columns, `sidebarCollapsed`, `filtersVisible`, `pageSize` 10/20/30/40/50); on `PATCH`, `uiPreferences` is merged with existing preferences. Profile: `{ name }` from 1 to 100 characters. Password: `currentPassword` and `newPassword` (≥6); applies account/IP lockout and on success increments `tokenVersion`, revoking every session. |
| Export and import | `GET /api/export/prompts` · `POST /api/import/prompts` | Exports own prompts as JSON `{ data: { version: "2.0", exportedAt, prompts, categories, tags } }` with `Content-Disposition` and N:M relations by name, preserving legacy fields. Imports formats `2.0` and `1.0`, updating by `id` when present or creating otherwise; detects the format by `version === "2.0"` and returns `{ success, imported: { prompts, upserted, created }, format }`. |
| System | `GET /api/version` | Public; returns `{ "version": "2.1.1" }` read-only. |
| MCP administration | `GET,POST,PATCH,DELETE /api/mcp/admin/token` · `GET /api/mcp/admin/stats` | Authenticated administrator with REST access only. `GET token` returns `{ data: { configured, token }, success }` with metadata but no hash or value; `POST token` receives `{ email }` of an active administrator, rotates the token (revoking previous ones) and returns `201` with `tokenValue` only once; `PATCH` receives `{ isEnabled }`; `DELETE` revokes the active token; with no active token it returns `404`. `stats` returns aggregated statistics by tool and user. Token administration actions are audited. |

## Security and operating rules

- Do not reproduce tokens, linked emails, passwords, cookies, secrets or other users' prompt content in responses, logs or documents.
- Load credentials from environment variables or a secure file with restricted permissions; do not pass them as visible `curl` arguments.
- Users must preserve owner isolation: do not modify or delete other users' prompts; other users' shared prompts are read-only. Administrators cannot disable their own REST access, demote themselves, deactivate themselves or delete themselves if they are the last active administrator.
- Changing a password, changing a role or deactivating an account increments `tokenVersion` and revokes sessions; failed attempts lock an account or IP for 5 failures for 15 minutes.
- Do not run load tests or saturation loops against production. The MCP limit is 80 requests per minute and 300 per 5 minutes per token and IP address; every retry counts. Stop on `429` and record rate-limit or `Retry-After` headers if present.

## Minimal example

MCP tool request (headers loaded outside the body):

```json
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"search_prompts","arguments":{"limit":1,"offset":0}}}
```

Observed response: SSE event with `id: 2`; `result.content[0].text` contains serialized JSON with this shape (excerpt):

```json
{"items":[{"id":"<ID>","title":"<TITLE>","version":1,"usageCount":0,"readOnly":false}],"total":<TOTAL>,"limit":1,"offset":0}
```

## Reference

- `manuales/manual-del-desarrollador-en.md`, sections "8.2 Verified state of the test suite", "9.11 Versioning and publishing" and "9.12 MCP integration, per-user permissions and Vercel Hobby compatibility"; scope: those sections. Details on tests, publishing, MCP integration, permissions and deployment limits.
- `CHANGELOG.md`, section "[2.1.1] — 2026-12-27"; scope: relation preservation fix and tag behaviour.
- `lib/mcp/tools.ts`, `lib/mcp/token.ts`, `lib/mcp/rate-limit.ts`, `lib/prompts/schemas.ts`, `lib/prompts/service.ts`, `middleware.ts` and `lib/api-access.ts`; scope: complete files. Reference implementation of authentication, tools, validation, permissions and rate limiting.
- `app/api/**/route.ts`; scope: complete route files. Implementation of REST and MCP routes.
- `prisma/schema.prisma`, models `Prompt`, `User`, `McpToken`, `McpAuditLog`, `McpUsageStat` and `McpRateLimit`; scope: cited models. Data schema and relations.

## Related documents

- `manuales/manual-del-desarrollador.md` and `manuales/manual-del-desarrollador-en.md`, sections 9.11 and 9.12; scope: development operation, versioning, deployment and MCP integration.
- `manuales/manual-de-usuario.md` and `manuales/manual-de-usuario-en.md`, complete document; scope: web interface usage.
- `README.md` and `README-ES.md`, feature and manuals sections; scope: project overview and links.
- `tests/unit/mcp-tools.test.ts`, `tests/unit/mcp-token.test.ts`, `tests/unit/mcp-rate-limit.test.ts`, `tests/api/mcp-route.test.ts`, `tests/api/mcp-protocol.test.ts` and `tests/api/mcp-admin.test.ts`; scope: automated MCP tests.

## Change log

| Version | Date | Change |
|---|---|---|
| 1.3 | 2026-12-27 | Public English version of internal manual 1.3, with references adapted to the repository's public documentation |
