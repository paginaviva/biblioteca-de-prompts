import type { McpServer } from "@modelcontextprotocol/server"
import {
  createPromptForUser,
  deletePromptForUser,
  getPromptForUser,
  listTaxonomies,
  searchPromptsForUser,
  updatePromptForUser,
} from "@/lib/prompts/service"
import { isPromptDomainError } from "@/lib/prompts/errors"
import {
  createPromptSchema,
  deletePromptSchema,
  getPromptSchema,
  mcpUpdatePromptSchema,
  searchPromptsSchema,
  type CreatePromptInput,
  type SearchPromptsInput,
  type UpdatePromptInput,
} from "@/lib/prompts/schemas"
import { serializePromptDetail } from "@/lib/prompts/serializers"
import { recordMcpAudit } from "./audit"
import { recordMcpUsage } from "./stats"
import type { McpAuthContext } from "./token"

const GENERIC_ERRORS: Record<string, string> = {
  invalidInput: "Invalid input",
  invalidTaxonomy: "Invalid taxonomy value",
  promptNotFound: "Prompt not found",
  versionConflict: "Version conflict",
  forbidden: "Forbidden",
}

function textResult(data: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data) }],
  }
}

function errorResult(message: string) {
  return {
    isError: true,
    content: [{ type: "text" as const, text: message }],
  }
}

async function runTool<T>(
  tool: string,
  auth: McpAuthContext,
  handler: () => Promise<T>,
  promptId?: string
) {
  try {
    const result = await handler()
    await recordMcpAudit({
      tool,
      userId: auth.user.id,
      tokenId: auth.token.id,
      promptId,
      success: true,
    })
    await recordMcpUsage(auth.user.id, tool)
    return textResult(result)
  } catch (error) {
    if (isPromptDomainError(error)) {
      await recordMcpAudit({
        tool,
        userId: auth.user.id,
        tokenId: auth.token.id,
        promptId: promptId ?? (error.details?.promptId as string | undefined),
        success: false,
        errorCode: error.code,
      })
      return errorResult(GENERIC_ERRORS[error.code] ?? "Invalid request")
    }
    await recordMcpAudit({
      tool,
      userId: auth.user.id,
      tokenId: auth.token.id,
      promptId,
      success: false,
      errorCode: "internal",
    })
    console.error(`MCP tool ${tool} failed`)
    return errorResult("Internal error")
  }
}

export function registerMcpTools(
  server: McpServer,
  auth: McpAuthContext
): void {
  server.registerTool(
    "create_prompt",
    {
      title: "Create prompt",
      description:
        "Create a prompt owned by the authenticated user. Requires title, body and type; taxonomy values must exist in the catalogs.",
      inputSchema: createPromptSchema,
    },
    async (args) =>
      runTool("create_prompt", auth, async () => {
        const created = await createPromptForUser(
          auth.user.id,
          args as CreatePromptInput
        )
        return serializePromptDetail(created, auth.user.id)
      })
  )

  server.registerTool(
    "search_prompts",
    {
      title: "Search prompts",
      description:
        "Search own prompts and shared prompts (read-only). Searches text fields and taxonomy names; returns paginated summaries.",
      inputSchema: searchPromptsSchema,
    },
    async (args) =>
      runTool("search_prompts", auth, () =>
        searchPromptsForUser(auth.user.id, args as SearchPromptsInput)
      )
  )

  server.registerTool(
    "get_prompt",
    {
      title: "Get prompt",
      description:
        "Get the full content and metadata of an own prompt or a shared prompt (read-only). Does not increment usageCount or lastUsedAt.",
      inputSchema: getPromptSchema,
    },
    async (args) =>
      runTool(
        "get_prompt",
        auth,
        () => getPromptForUser(auth.user.id, args.id),
        args.id
      )
  )

  server.registerTool(
    "update_prompt",
    {
      title: "Update prompt",
      description:
        "Update an own prompt. Requires expectedVersion; rejects edits when it does not match the current version. Updates increment version when no new version is provided.",
      inputSchema: mcpUpdatePromptSchema,
    },
    async (args) =>
      runTool(
        "update_prompt",
        auth,
        async () => {
          const { id, expectedVersion, ...input } = args
          const updated = await updatePromptForUser(
            auth.user.id,
            id,
            input as UpdatePromptInput,
            { requireVersion: true, expectedVersion }
          )
          return serializePromptDetail(updated, auth.user.id)
        },
        args.id
      )
  )

  server.registerTool(
    "delete_prompt",
    {
      title: "Delete prompt",
      description:
        "Delete an own prompt directly. Only single-prompt deletion is supported; no bulk operations.",
      inputSchema: deletePromptSchema,
    },
    async (args) =>
      runTool(
        "delete_prompt",
        auth,
        async () => {
          await deletePromptForUser(auth.user.id, args.id)
          return { deleted: true, id: args.id }
        },
        args.id
      )
  )

  server.registerTool(
    "list_taxonomies",
    {
      title: "List taxonomies",
      description:
        "List the available types, statuses, languages, categories, tags, platforms, model hints, use cases and client projects.",
      inputSchema: {},
    },
    async () =>
      runTool("list_taxonomies", auth, () => listTaxonomies())
  )
}
