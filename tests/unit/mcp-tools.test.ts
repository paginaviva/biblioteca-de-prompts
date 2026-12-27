/**
 * @jest-environment node
 */

jest.mock("@/lib/prompts/service", () => ({
  createPromptForUser: jest.fn(),
  searchPromptsForUser: jest.fn(),
  getPromptForUser: jest.fn(),
  updatePromptForUser: jest.fn(),
  deletePromptForUser: jest.fn(),
  listTaxonomies: jest.fn(),
}))

jest.mock("@/lib/mcp/audit", () => ({ recordMcpAudit: jest.fn() }))
jest.mock("@/lib/mcp/stats", () => ({ recordMcpUsage: jest.fn() }))

import type { McpServer } from "@modelcontextprotocol/server"
import { registerMcpTools } from "@/lib/mcp/tools"
import {
  createPromptForUser,
  deletePromptForUser,
  getPromptForUser,
  listTaxonomies,
  searchPromptsForUser,
  updatePromptForUser,
} from "@/lib/prompts/service"
import { recordMcpAudit } from "@/lib/mcp/audit"
import { recordMcpUsage } from "@/lib/mcp/stats"
import { PromptDomainError } from "@/lib/prompts/errors"

type Registered = {
  config: Record<string, unknown>
  cb: (args: Record<string, unknown>) => Promise<unknown>
}

const auth = {
  user: {
    id: "u1",
    email: "admin@example.com",
    name: "Admin",
    role: "admin",
  },
  token: { id: "tok-1", ownerEmail: "admin@example.com" },
}

function setup() {
  const tools = new Map<string, Registered>()
  const server = {
    registerTool: jest.fn(
      (
        name: string,
        config: Record<string, unknown>,
        cb: (args: Record<string, unknown>) => Promise<unknown>
      ) => {
        tools.set(name, { config, cb })
      }
    ),
  } as unknown as McpServer
  registerMcpTools(server, auth)
  return tools
}

function parseResult(result: unknown) {
  return JSON.parse(
    (result as { content: Array<{ text: string }> }).content[0].text
  )
}

describe("MCP tool registration", () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it("registers the six required tools", () => {
    const tools = setup()
    expect([...tools.keys()].sort()).toEqual([
      "create_prompt",
      "delete_prompt",
      "get_prompt",
      "list_taxonomies",
      "search_prompts",
      "update_prompt",
    ])
  })

  it("creates a prompt and records audit and usage", async () => {
    ;(createPromptForUser as jest.Mock).mockResolvedValue({
      id: "p1",
      title: "Title",
      body: "Body",
      prePrompt: null,
      manualDeUso: null,
      description: null,
      type: "USER",
      status: "DRAFT",
      language: "es",
      platform: null,
      modelHint: null,
      useCase: null,
      clientOrProject: null,
      isFavorite: false,
      isShared: false,
      version: 1,
      changelog: null,
      notes: null,
      usageCount: 0,
      lastUsedAt: null,
      userId: "u1",
      createdAt: new Date("2026-12-26"),
      updatedAt: new Date("2026-12-26"),
      categories: [],
      tags: [],
      platforms: [],
      modelHints: [],
      useCases: [],
      clientProjects: [],
    })

    const tools = setup()
    const result = await tools.get("create_prompt")!.cb({
      title: "Title",
      body: "Body",
      type: "USER",
    })

    expect(createPromptForUser).toHaveBeenCalledWith(
      "u1",
      expect.objectContaining({ title: "Title", body: "Body", type: "USER" })
    )
    expect(parseResult(result).id).toBe("p1")
    expect(recordMcpAudit).toHaveBeenCalledWith(
      expect.objectContaining({ tool: "create_prompt", success: true })
    )
    expect(recordMcpUsage).toHaveBeenCalledWith("u1", "create_prompt")
  })

  it("gets a prompt without touching usage counters and searches with pagination", async () => {
    ;(getPromptForUser as jest.Mock).mockResolvedValue({ id: "p1", body: "Body" })
    ;(searchPromptsForUser as jest.Mock).mockResolvedValue({
      items: [],
      total: 0,
      limit: 20,
      offset: 0,
    })

    const tools = setup()
    const getResult = await tools.get("get_prompt")!.cb({ id: "p1" })
    expect(getPromptForUser).toHaveBeenCalledWith("u1", "p1")
    expect(parseResult(getResult).body).toBe("Body")

    await tools.get("search_prompts")!.cb({ query: "x", limit: 20, offset: 0 })
    expect(searchPromptsForUser).toHaveBeenCalledWith(
      "u1",
      expect.objectContaining({ query: "x", limit: 20, offset: 0 })
    )
  })

  it("updates with expected version and deletes a single prompt", async () => {
    ;(updatePromptForUser as jest.Mock).mockResolvedValue({
      id: "p1",
      title: "Updated",
      body: "Body",
      prePrompt: null,
      manualDeUso: null,
      description: null,
      type: "USER",
      status: "DRAFT",
      language: "es",
      platform: null,
      modelHint: null,
      useCase: null,
      clientOrProject: null,
      isFavorite: false,
      isShared: false,
      version: 3,
      changelog: null,
      notes: null,
      usageCount: 0,
      lastUsedAt: null,
      userId: "u1",
      createdAt: new Date("2026-12-26"),
      updatedAt: new Date("2026-12-26"),
      categories: [],
      tags: [],
      platforms: [],
      modelHints: [],
      useCases: [],
      clientProjects: [],
    })
    ;(deletePromptForUser as jest.Mock).mockResolvedValue(undefined)

    const tools = setup()
    const updateResult = await tools.get("update_prompt")!.cb({
      id: "p1",
      expectedVersion: 2,
      title: "Updated",
    })
    expect(updatePromptForUser).toHaveBeenCalledWith(
      "u1",
      "p1",
      { title: "Updated" },
      { requireVersion: true, expectedVersion: 2 }
    )
    expect(parseResult(updateResult).title).toBe("Updated")

    const deleteResult = await tools.get("delete_prompt")!.cb({ id: "p1" })
    expect(deletePromptForUser).toHaveBeenCalledWith("u1", "p1")
    expect(parseResult(deleteResult)).toEqual({ deleted: true, id: "p1" })
  })

  it("lists taxonomies", async () => {
    ;(listTaxonomies as jest.Mock).mockResolvedValue({ types: [] })
    const tools = setup()
    const result = await tools.get("list_taxonomies")!.cb({})
    expect(parseResult(result)).toEqual({ types: [] })
  })

  it("maps domain errors to generic messages without audit leaks", async () => {
    ;(getPromptForUser as jest.Mock).mockRejectedValue(
      new PromptDomainError("versionConflict", 409)
    )
    const tools = setup()
    const result = (await tools.get("get_prompt")!.cb({ id: "p1" })) as {
      isError: boolean
      content: Array<{ text: string }>
    }

    expect(result.isError).toBe(true)
    expect(result.content[0].text).toBe("Version conflict")
    expect(recordMcpAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        tool: "get_prompt",
        success: false,
        errorCode: "versionConflict",
      })
    )
  })

  it("returns a generic internal error on unexpected failures", async () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => undefined)
    ;(deletePromptForUser as jest.Mock).mockRejectedValue(
      new Error("database exploded")
    )
    const tools = setup()
    const result = (await tools.get("delete_prompt")!.cb({ id: "p1" })) as {
      isError: boolean
      content: Array<{ text: string }>
    }

    expect(result.isError).toBe(true)
    expect(result.content[0].text).toBe("Internal error")
    expect(result.content[0].text).not.toContain("database")
    consoleError.mockRestore()
  })
})
