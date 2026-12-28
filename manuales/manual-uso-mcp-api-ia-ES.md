# Manual de uso para agentes de inteligencia artificial — MCP y API REST

| Campo | Valor |
|---|---|
| Versión | 1.3 |
| Fecha | 2026-12-27 |
| Estado | Vigente (revisado contra el código del commit `7ae35f1` y las comprobaciones de producción del 2026-12-27) |
| Ámbito | Biblioteca de Prompts / Prompt Library (`paginaviva/prompt-library`), versión desplegada `2.1.1` (etiqueta `v2.1.1`) |
| Propósito | Guiar a un agente de inteligencia artificial en el uso operativo del servidor MCP en `/api/mcp` y de la API REST |
| Fuentes | Código del repositorio en la etiqueta `v2.1.1` (commit `7ae35f1`), comprobaciones de producción del 2026-12-27 y documentación pública referenciada |

## Idea central

Manual operativo para que un agente de inteligencia artificial use el servidor MCP de Biblioteca de Prompts en `/api/mcp` (JSON-RPC 2.0 sobre Streamable HTTP) y la API REST del proyecto. Incluye autenticación, protocolo, las seis herramientas MCP, el catálogo de rutas REST, permisos, errores y límites; el detalle ampliado está en la documentación referenciada.

## Puntos clave

- **Autenticación MCP:** `Authorization: Bearer <token>` y `X-MCP-Email: <correo vinculado>`. El token se crea solo para una cuenta administradora activa, se guarda como hash SHA-256 y cada petición exige token habilitado, no revocado, correo coincidente, cuenta activa y `mcpAccess` activo.
- **Autenticación REST:** las rutas protegidas exigen sesión NextAuth; sin sesión responden `401` y con `restApiAccess = false` responden `403`. Son públicas `/api/auth/*`, `/api/version` y `/api/mcp`; `/api/mcp/admin/*` queda tras sesión y rol administrador.
- **Protocolo MCP observado:** `initialize` responde `200` con `text/event-stream`, `serverInfo.name` configurable (`prompt-library` por defecto) y versión `2.1.1`, sin `Mcp-Session-Id`; después se envía `notifications/initialized` (`202` sin cuerpo). Las herramientas se invocan por `POST /api/mcp`; `GET` con cabeceras válidas respondió `405` con `application/json` y la ruta declara también `DELETE` (no verificado en producción).
- **Resultado de herramientas:** las respuestas observadas traen `result.content[0].text` con un JSON serializado; `result.structuredContent` no se observó en esta implementación. `result.isError: true` o un error JSON-RPC indican rechazo; valide por código o subcadena sin distinguir mayúsculas.
- **Datos y límites:** los prompts propios y los compartidos ajenos se leen; solo el propietario modifica o elimina. `get_prompt` no modifica `usageCount` ni `lastUsedAt`. `update_prompt` exige `expectedVersion`; en `2.1.1` conserva las relaciones N:M omitidas y las limpia con lista vacía o `categoryId: null`. Límite MCP: 80 peticiones por minuto y 300 por 5 minutos por token y dirección IP; detenerse ante `429`.

## Protocolo y autenticación MCP

- **Endpoint:** `POST {APP_URL}/api/mcp` con `Content-Type: application/json` y `Accept: application/json, text/event-stream`.
- **Sesión:** no usa cookies ni sesión; cada petición se autentica con `Authorization` y `X-MCP-Email`. El correo se normaliza sin distinguir mayúsculas.
- **Respuestas SSE:** agrupe eventos por líneas en blanco, concatene las líneas `data:` de cada evento y seleccione el JSON cuyo `id` coincida con la petición; descarte notificaciones de progreso. Si el servidor devolviera `Mcp-Session-Id`, reenvíelo en las peticiones posteriores.
- **Secuencia:** `initialize` (`params`: `protocolVersion`, `capabilities`, `clientInfo`) → `notifications/initialized` sin `id` → `tools/list` → `tools/call`. Si aparece un error de sesión, repita `initialize` y `notifications/initialized` una vez; si persiste, deténgase.
- **Errores HTTP MCP:** `401 {"error":"Unauthorized"}` por credenciales ausentes o inválidas; `429 {"error":"Too many requests"}` por límite; `503 {"error":"Service unavailable"}` si falla el almacén de limitación; `405` en `GET` con cabeceras válidas. Los errores de herramienta llegan como `result.isError: true` con mensajes como `Invalid input`, `Invalid taxonomy value`, `Prompt not found`, `Version conflict`, `Forbidden` o `Internal error`.
- **Limitación configurable:** `MCP_RATE_LIMIT_WINDOW_1_SECONDS` (60), `MCP_RATE_LIMIT_MAX_1` (80), `MCP_RATE_LIMIT_WINDOW_2_SECONDS` (300), `MCP_RATE_LIMIT_MAX_2` (300) y `MCP_SERVER_NAME` (`prompt-library`). La dirección IP se extrae del primer valor de `x-forwarded-for`, después de `x-real-ip` o como `unknown`.
- **Auditoría y estadísticas:** cada llamada registra auditoría (`tool`, `userId`, `tokenId`, `promptId`, `success`, `errorCode`) y estadísticas por usuario y herramienta, sin guardar el token ni el contenido de los prompts.

## Herramientas MCP

Use solo argumentos declarados por `tools/list`; los valores de `type`, `status`, `language` y relaciones deben existir en los catálogos.

| Herramienta | Argumentos y reglas | Resultado |
|---|---|---|
| `create_prompt` | Obligatorios: `title` (1-300), `body` (1-100000), `type` (de catálogo). Opcionales: `description` (≤5000), `prePrompt` y `manualDeUso` (≤100000), `status` (por defecto `DRAFT`), `language` (por defecto `es`), `isFavorite` (`false`), `isShared`, `version` (entero ≥1, por defecto 1), `changelog` y `notes` (≤10000), `categoryId` o `categoryIds`, `tagIds`, `platformIds`, `modelHintIds`, `useCaseIds`, `clientProjectIds` (listas de hasta 100 identificadores). `type` y `status` se guardan como slug en mayúsculas y `language` en minúsculas; las categorías hijas añaden su categoría padre. | Devuelve el detalle completo del prompt, `version: 1`, `usageCount: 0`, `lastUsedAt: null`, `readOnly: false`. |
| `search_prompts` | `query` (≤200; palabras en AND sobre título, descripción, cuerpo, prePrompt, manualDeUso y nombres de taxonomías), filtros `type`, `status`, `language`, `categoryIds`, `tagIds`, `platformIds`, `modelHintIds`, `useCaseIds`, `clientProjectIds`, `isFavorite`, `isShared`; `limit` 1-100 (20 por defecto), `offset` ≥0 (0 por defecto). | Devuelve `items`, `total`, `limit`, `offset`; cada elemento es un resumen con `id`, `title`, `description`, `type`, `status`, `language`, `isFavorite`, `isShared`, `version`, `usageCount`, `lastUsedAt`, `createdAt`, `updatedAt`, `readOnly` y nombres de taxonomías. Incluye propios y compartidos ajenos; ordena por `updatedAt` descendente. |
| `get_prompt` | `id` (1-100). Permite propios y compartidos ajenos. | Devuelve el detalle completo (`body`, `prePrompt`, `manualDeUso`, campos de control, relaciones y `readOnly`). No incrementa `usageCount` ni actualiza `lastUsedAt`. |
| `update_prompt` | `id` y `expectedVersion` (entero ≥1) obligatorios. Campos opcionales: todos los de edición de `create_prompt` (`title`, `description`, `body`, `prePrompt`, `manualDeUso`, `type`, `status`, `language`, `isFavorite`, `isShared`, `version`, `changelog`, `notes`, `categoryId`, `categoryIds`, `tagIds`, `platformIds`, `modelHintIds`, `useCaseIds`, `clientProjectIds`). Solo propietario. Si `expectedVersion` no coincide devuelve conflicto; si se omite `version`, se incrementa en 1. Los grupos N:M omitidos se conservan; lista vacía o `categoryId: null` los limpia. | Devuelve el detalle actualizado; los errores de versión no modifican el prompt. |
| `delete_prompt` | `id`. Solo propietario; eliminación directa de un único prompt. | Devuelve `{ "deleted": true, "id": "<id>" }`. Un identificador inexistente o ajeno devuelve error genérico `Prompt not found`. |
| `list_taxonomies` | Sin argumentos. | Devuelve `types`, `statuses`, `languages`, `categories`, `tags`, `platforms`, `modelHints`, `useCases` y `clientProjects`. Cada elemento tiene al menos `id`, `name` y `slug`; `categories` añade `parentId`; las entidades salvo `tags` añaden `sortOrder`; las no vacías añaden `createdAt` y `updatedAt`. Un catálogo vacío es válido. |

## API REST

Todas las rutas bajo `/api` requieren sesión salvo las indicadas como públicas. Los códigos de error de validación habituales son `400` con `{ "error", "details" }`; los recursos ajenos o inexistentes devuelven `404` genérico. Los catálogos con CRUD permiten `GET` a cualquier usuario autenticado y `POST`, `PUT` y `DELETE` solo al administrador.

| Área | Rutas y métodos | Comportamiento |
|---|---|---|
| Autenticación | `GET,POST /api/auth/[...nextauth]` · `POST /api/auth/register` | NextAuth con credenciales (JWT, página `/auth/signin`, error `/auth/error`). Registro público con `name` (≥2), `email` válido y `password` (≥6); crea rol `user`. Bloqueo de 5 intentos fallidos durante 15 minutos por cuenta y por IP. |
| Prompts | `GET,POST /api/prompts` | `GET` autenticado: solo prompts propios; filtros de consulta `search`, `categoryId`/`categoryIds`, `platform`/`platformIds`, `tagIds`, `clientProjectIds`, `useCaseIds`, `status`, `language`, `isFavorite=true`; búsqueda por palabras en AND; devuelve `{ items, total }` ordenado por `updatedAt` descendente, sin paginación. `POST` crea un prompt propio (mismo esquema que MCP más campos heredados `platform`, `modelHint`, `useCase`, `clientOrProject`) y responde `201 { data, success }`. |
| Prompt individual | `GET,PUT,DELETE /api/prompts/[id]` | `GET` permite propios y compartidos ajenos. `PUT` solo propietario: actualización parcial sin `expectedVersion`; conserva relaciones N:M omitidas y las limpia con lista vacía o `categoryId: null`; `version` solo cambia si se envía. `DELETE` solo propietario. |
| Uso y favorito | `PATCH /api/prompts/[id]/usage` · `PATCH /api/prompts/[id]/favorite` | `usage` permite propios y compartidos ajenos; incrementa `usageCount` y actualiza `lastUsedAt`; devuelve `404` si no procede. `favorite` es solo propietario, recibe `{ "isFavorite": boolean }` y no reemplaza relaciones N:M. |
| Compartidos | `GET /api/shared/prompts` | Lista los prompts compartidos por otros usuarios, excluyendo los propios; admite `search` por palabras en AND; devuelve `{ items, total }`. |
| Categorías y etiquetas | `GET,POST /api/categories` · `PUT,DELETE /api/categories/[id]` · `GET,POST /api/tags` · `PUT,DELETE /api/tags/[id]` | Categorías: `GET` devuelve el árbol con `parent`, `children` y recuento de prompts del usuario; `POST` admite `name`, `slug`, `parentId` y `sortOrder` con máximo de dos niveles; `PUT` admite los mismos campos opcionales y `parentId` anulable; no se admite padre inexistente, nieto ni autocategoría. Etiquetas: `POST` con `name` y `slug`; `PUT` admite `name` y `slug` opcionales. `DELETE` elimina la entidad y sus asociaciones; en categorías, eliminar una categoría padre elimina también sus hijas; no elimina los prompts. |
| Catálogos | `/api/types`, `/api/statuses`, `/api/languages` (y `/[id]`) | `GET` admite `search` por nombre. `POST` admite `name`, `slug` y `sortOrder`; el slug se normaliza y un duplicado devuelve `409`. `PUT` y `DELETE` solo administrador. Borrar un catálogo no modifica los valores de prompts existentes. |
| Entidades N:M | `/api/platforms`, `/api/client-projects`, `/api/use-cases`, `/api/model-hints` (y `/[id]`) | `GET` admite `search` por nombre. `POST` solo recibe `name`; el slug se deriva del nombre y un duplicado devuelve `409`. `PUT` admite `name`, `slug` y `sortOrder`; `DELETE` elimina asociaciones y conserva los prompts. |
| Usuarios | `GET,POST,PUT /api/users` · `PATCH,DELETE /api/users/[id]` | Solo administrador. `GET` lista; `POST` crea con `name`, `email`, `password` (≥6), `role`, `mcpAccess` y `restApiAccess`; `PUT` actualiza por `id` y aplica protección del último administrador activo, no permite desactivar el acceso REST propio y revoca sesiones al cambiar rol, acceso REST o contraseña. `PATCH` activa o desactiva usuarios; `DELETE` elimina la cuenta y sus prompts en transacción; no se permite autodesactivarse, autodestruirse ni dejar sin administrador activo. |
| Cuenta | `GET,PATCH /api/user/preferences` · `PATCH /api/user/profile` · `PATCH /api/user/password` | Preferencias: modo `cards`/`list`/`most-used`, idioma `en-GB`/`es-ES`/`null` y `uiPreferences` (tema, color de acento, orden de filtros, columnas, `sidebarCollapsed`, `filtersVisible`, `pageSize` 10/20/30/40/50); en `PATCH`, `uiPreferences` se fusiona con las preferencias existentes. Perfil: `{ name }` de 1 a 100 caracteres. Contraseña: `currentPassword` y `newPassword` (≥6); aplica bloqueo por cuenta/IP y al acertar incrementa `tokenVersion`, por lo que revoca todas las sesiones. |
| Exportación e importación | `GET /api/export/prompts` · `POST /api/import/prompts` | Exporta los prompts propios en JSON `{ data: { version: "2.0", exportedAt, prompts, categories, tags } }` con `Content-Disposition` y relaciones N:M por nombre, conservando campos heredados. Importa formatos `2.0` y `1.0`, actualizando por `id` si existe o creando en caso contrario; detecta el formato por `version === "2.0"` y devuelve `{ success, imported: { prompts, upserted, created }, format }`. |
| Sistema | `GET /api/version` | Pública; devuelve `{ "version": "2.1.1" }` en solo lectura. |
| Administración MCP | `GET,POST,PATCH,DELETE /api/mcp/admin/token` · `GET /api/mcp/admin/stats` | Solo administrador autenticado y con acceso REST. `GET token` devuelve `{ data: { configured, token }, success }` con metadatos sin hash ni valor; `POST token` recibe `{ email }` de administrador activo, rota el token (revoca los anteriores) y devuelve `201` con `tokenValue` una sola vez; `PATCH` recibe `{ isEnabled }`; `DELETE` revoca el token activo; sin token activo responde `404`. `stats` devuelve estadísticas agregadas por herramienta y usuario. Las acciones de administración del token quedan auditadas. |

## Seguridad y reglas operativas

- No reproduzca tokens, correos vinculados, contraseñas, cookies, secretos ni contenido de prompts ajenos en respuestas, registros ni documentos.
- Cargue las credenciales desde variables de entorno o un archivo seguro con permisos restringidos; no las incluya en argumentos visibles de `curl`.
- Los usuarios deben mantener el aislamiento por propietario: no modificar ni eliminar prompts ajenos; los compartidos ajenos son de solo lectura. Los administradores no pueden desactivar su propio acceso REST, degradarse, desactivarse ni eliminarse si son el último administrador activo.
- Cambiar contraseña, cambiar rol o desactivar una cuenta incrementa `tokenVersion` y revoca sesiones; el bloqueo por intentos fallidos es de 5 fallos durante 15 minutos por cuenta y por IP.
- No ejecute pruebas de carga ni bucles de saturación contra producción. El límite MCP es de 80 peticiones por minuto y 300 por 5 minutos por token y dirección IP; cada reintento cuenta. Deténgase ante `429` y registre las cabeceras de límite o `Retry-After` si aparecen.

## Ejemplo mínimo

Petición de herramienta MCP (cabeceras cargadas fuera del cuerpo):

```json
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"search_prompts","arguments":{"limit":1,"offset":0}}}
```

Respuesta observada: evento SSE con `id: 2`; `result.content[0].text` contiene un JSON serializado con esta forma (extracto):

```json
{"items":[{"id":"<ID>","title":"<TITULO>","version":1,"usageCount":0,"readOnly":false}],"total":<TOTAL>,"limit":1,"offset":0}
```

## Referencia

- `manuales/manual-del-desarrollador.md`, secciones «8.2 Estado verificado del conjunto de pruebas», «9.11 Versionado y publicación» y «9.12 Integración MCP, permisos por usuario y compatibilidad con Vercel Hobby»; alcance: esas secciones. Detalla pruebas, publicación, integración MCP, permisos y límites de despliegue.
- `CHANGELOG.md`, sección «[2.1.1] — 2026-12-27»; alcance: corrección de conservación de relaciones y comportamiento de etiquetas.
- `lib/mcp/tools.ts`, `lib/mcp/token.ts`, `lib/mcp/rate-limit.ts`, `lib/prompts/schemas.ts`, `lib/prompts/service.ts`, `middleware.ts` y `lib/api-access.ts`; alcance: archivos completos. Implementación de referencia de autenticación, herramientas, validación, permisos y limitación.
- `app/api/**/route.ts`; alcance: archivos de ruta completos. Implementación de las rutas REST y MCP.
- `prisma/schema.prisma`, modelos `Prompt`, `User`, `McpToken`, `McpAuditLog`, `McpUsageStat` y `McpRateLimit`; alcance: modelos citados. Esquema de datos y relaciones.

## Documentos relacionados

- `manuales/manual-del-desarrollador.md` y `manuales/manual-del-desarrollador-en.md`, secciones «9.11» y «9.12»; alcance: operación de desarrollo, versionado, despliegue e integración MCP.
- `manuales/manual-de-usuario.md` y `manuales/manual-de-usuario-en.md`, documento completo; alcance: uso de la interfaz web.
- `README.md` y `README-ES.md`, secciones de características y manuales; alcance: descripción general y enlaces del proyecto.
- `tests/unit/mcp-tools.test.ts`, `tests/unit/mcp-token.test.ts`, `tests/unit/mcp-rate-limit.test.ts`, `tests/api/mcp-route.test.ts`, `tests/api/mcp-protocol.test.ts` y `tests/api/mcp-admin.test.ts`; alcance: pruebas automatizadas de MCP.

## Control de cambios

| Versión | Fecha | Cambio |
|---|---|---|
| 1.3 | 2026-12-27 | Versión pública en español del manual interno 1.3, con referencias adaptadas a la documentación pública del repositorio |
