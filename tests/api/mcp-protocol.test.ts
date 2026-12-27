/**
 * @jest-environment node
 */

jest.mock("@/lib/mcp/token", () => {
  class McpAuthError extends Error {
    status = 401
  }
  return {
    authenticateMcpRequest: jest.fn(async () => ({
      user: {
        id: "u1",
        email: "admin@example.com",
        name: "Admin",
        role: "admin",
      },
      token: { id: "tok-1", ownerEmail: "admin@example.com" },
    })),
    McpAuthError,
  }
})

jest.mock("@/lib/auth-security", () => ({
  extractClientIp: () => "203.0.113.10",
}))

jest.mock("@/lib/mcp/rate-limit", () => {
  class McpRateLimitError extends Error {
    status = 429
  }
  return {
    enforceMcpRateLimit: jest.fn(async () => undefined),
    McpRateLimitError,
  }
})

jest.mock("@/lib/prompts/service", () => ({
  createPromptForUser: jest.fn(),
  searchPromptsForUser: jest.fn(),
  getPromptForUser: jest.fn(),
  updatePromptForUser: jest.fn(),
  deletePromptForUser: jest.fn(),
  listTaxonomies: jest.fn(async () => ({
    types: [],
    statuses: [],
    languages: [],
    categories: [],
    tags: [],
    platforms: [],
    modelHints: [],
    useCases: [],
    clientProjects: [],
  })),
}))

jest.mock("@/lib/mcp/audit", () => ({
  recordMcpAudit: jest.fn(async () => undefined),
}))

jest.mock("@/lib/mcp/stats", () => ({
  recordMcpUsage: jest.fn(async () => undefined),
}))

import { NextRequest } from "next/server"
import { POST } from "@/app/api/mcp/route"

describe("/api/mcp Streamable HTTP protocol", () => {
  it("answers initialize and tools/list with the six tools", async () => {
    const headers = {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      authorization: "Bearer test-token",
      "x-mcp-email": "admin@example.com",
    }

    const initRequest = new NextRequest("http://localhost:3000/api/mcp", {
      method: "POST",
      headers,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2024-11-05",
          capabilities: {},
          clientInfo: { name: "jest", version: "1.0.0" },
        },
      }),
    })
    const initResponse = await POST(initRequest)
    expect(initResponse.status).toBe(200)
    const initBody = await initResponse.text()
    expect(initBody).toContain("prompt-library")

    const listRequest = new NextRequest("http://localhost:3000/api/mcp", {
      method: "POST",
      headers,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/list",
        params: {},
      }),
    })
    const listResponse = await POST(listRequest)
    expect(listResponse.status).toBe(200)
    const listBody = await listResponse.text()
    for (const tool of [
      "create_prompt",
      "search_prompts",
      "get_prompt",
      "update_prompt",
      "delete_prompt",
      "list_taxonomies",
    ]) {
      expect(listBody).toContain(tool)
    }
  })
})
