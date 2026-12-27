/**
 * @jest-environment node
 */

const mockHandler = jest.fn(async () => new Response("mcp-ok"))
jest.mock("mcp-handler", () => ({
  createMcpHandler: jest.fn(() => mockHandler),
}))

const mockAuthenticate = jest.fn()
jest.mock("@/lib/mcp/token", () => {
  class McpAuthError extends Error {
    status = 401
  }
  return {
    authenticateMcpRequest: (...args: unknown[]) => mockAuthenticate(...args),
    McpAuthError,
  }
})

jest.mock("@/lib/auth-security", () => ({
  extractClientIp: () => "203.0.113.10",
}))

const mockEnforce = jest.fn()
jest.mock("@/lib/mcp/rate-limit", () => {
  class McpRateLimitError extends Error {
    status = 429
  }
  return {
    enforceMcpRateLimit: (...args: unknown[]) => mockEnforce(...args),
    McpRateLimitError,
  }
})

jest.mock("@/lib/mcp/tools", () => ({
  registerMcpTools: jest.fn(),
}))

import { NextRequest } from "next/server"
import { GET, POST } from "@/app/api/mcp/route"
import { McpAuthError } from "@/lib/mcp/token"
import { McpRateLimitError } from "@/lib/mcp/rate-limit"
import { createMcpHandler } from "mcp-handler"

const auth = {
  user: { id: "u1", email: "admin@example.com", name: "Admin", role: "admin" },
  token: { id: "tok-1", ownerEmail: "admin@example.com" },
}

describe("/api/mcp", () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it("returns 401 without valid Bearer authentication", async () => {
    mockAuthenticate.mockRejectedValue(new McpAuthError(401))
    const request = new NextRequest("http://localhost:3000/api/mcp", {
      method: "POST",
    })
    const response = await POST(request)
    expect(response.status).toBe(401)
    expect(mockHandler).not.toHaveBeenCalled()
  })

  it("returns 429 when rate limited", async () => {
    mockAuthenticate.mockResolvedValue(auth)
    mockEnforce.mockRejectedValue(new McpRateLimitError())
    const response = await GET(
      new NextRequest("http://localhost:3000/api/mcp")
    )
    expect(response.status).toBe(429)
    expect(mockHandler).not.toHaveBeenCalled()
  })

  it("delegates authenticated requests to the MCP handler", async () => {
    mockAuthenticate.mockResolvedValue(auth)
    mockEnforce.mockResolvedValue(undefined)
    const request = new NextRequest("http://localhost:3000/api/mcp", {
      method: "POST",
      headers: {
        authorization: "Bearer raw",
        "x-mcp-email": "admin@example.com",
      },
    })

    const response = await POST(request)

    expect(response.status).toBe(200)
    await expect(response.text()).resolves.toBe("mcp-ok")
    expect(mockEnforce).toHaveBeenCalledWith({
      tokenId: "tok-1",
      ip: "203.0.113.10",
    })
    expect(createMcpHandler).toHaveBeenCalled()
    expect(mockHandler).toHaveBeenCalledWith(request)
  })

  it("returns 503 when the rate limit store fails", async () => {
    mockAuthenticate.mockResolvedValue(auth)
    mockEnforce.mockRejectedValue(new Error("db down"))
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => undefined)
    const response = await POST(
      new NextRequest("http://localhost:3000/api/mcp", { method: "POST" })
    )
    expect(response.status).toBe(503)
    consoleError.mockRestore()
  })
})
