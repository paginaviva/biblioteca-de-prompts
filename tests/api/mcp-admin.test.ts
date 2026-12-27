/**
 * @jest-environment node
 */

jest.mock("next-intl/server", () => ({
  getTranslations: jest.fn(async () => {
    const messages = require("../../messages/en-GB.json")
    return (key: string) => messages.Api?.[key] ?? key
  }),
}))

const mockAuth = jest.fn()
jest.mock("@/lib/auth", () => ({ auth: () => mockAuth() }))

jest.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: jest.fn() } },
}))

import { prisma } from "@/lib/prisma"

const mockPrisma = prisma as unknown as { user: { findUnique: jest.Mock } }

const mockGetActiveMcpToken = jest.fn()
const mockRotateMcpToken = jest.fn()
const mockSetMcpTokenEnabled = jest.fn()
const mockRevokeMcpToken = jest.fn()
jest.mock("@/lib/mcp/token", () => ({
  getActiveMcpToken: (...args: unknown[]) => mockGetActiveMcpToken(...args),
  rotateMcpToken: (...args: unknown[]) => mockRotateMcpToken(...args),
  setMcpTokenEnabled: (...args: unknown[]) => mockSetMcpTokenEnabled(...args),
  revokeMcpToken: (...args: unknown[]) => mockRevokeMcpToken(...args),
  normalizeEmail: (email: string) => email.trim().toLowerCase(),
}))

jest.mock("@/lib/mcp/audit", () => ({
  recordMcpAudit: jest.fn().mockResolvedValue(undefined),
}))

const mockListStats = jest.fn()
jest.mock("@/lib/mcp/stats", () => ({
  listMcpUsageStats: (...args: unknown[]) => mockListStats(...args),
}))

import { NextRequest } from "next/server"
import { GET, POST, PATCH, DELETE } from "@/app/api/mcp/admin/token/route"
import { GET as GET_STATS } from "@/app/api/mcp/admin/stats/route"

const adminSession = {
  user: { id: "admin-1", role: "admin", email: "admin@example.com" },
}

const tokenRecord = {
  id: "tok-1",
  ownerEmail: "admin@example.com",
  isEnabled: true,
  revokedAt: null,
  lastUsedAt: null,
  createdAt: new Date("2026-12-26"),
  updatedAt: new Date("2026-12-26"),
}

describe("/api/mcp/admin/token", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockAuth.mockResolvedValue(adminSession)
  })

  it("rejects non-admin sessions", async () => {
    mockAuth.mockResolvedValue({ user: { id: "u1", role: "user" } })
    const request = new NextRequest("http://localhost:3000/api/mcp/admin/token")
    const response = await GET(request)
    expect(response.status).toBe(401)
  })

  it("returns token status without exposing hashes", async () => {
    mockGetActiveMcpToken.mockResolvedValue(tokenRecord)
    const request = new NextRequest("http://localhost:3000/api/mcp/admin/token")
    const response = await GET(request)
    const data = await response.json()
    expect(response.status).toBe(200)
    expect(data.data.configured).toBe(true)
    expect(data.data.token.tokenHash).toBeUndefined()
  })

  it("rejects generating a token for a non-admin owner", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "u1",
      role: "user",
      isActive: true,
    })
    const request = new NextRequest("http://localhost:3000/api/mcp/admin/token", {
      method: "POST",
      body: JSON.stringify({ email: "user@example.com" }),
    })
    const response = await POST(request)
    expect(response.status).toBe(400)
    expect(mockRotateMcpToken).not.toHaveBeenCalled()
  })

  it("generates and rotates a token returning the value once", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "admin-1",
      role: "admin",
      isActive: true,
    })
    mockRotateMcpToken.mockResolvedValue({
      token: "plain-token-value",
      record: tokenRecord,
    })
    const request = new NextRequest("http://localhost:3000/api/mcp/admin/token", {
      method: "POST",
      body: JSON.stringify({ email: "Admin@Example.com" }),
    })
    const response = await POST(request)
    const data = await response.json()

    expect(response.status).toBe(201)
    expect(data.data.tokenValue).toBe("plain-token-value")
    expect(mockRotateMcpToken).toHaveBeenCalledWith(
      "admin-1",
      "admin@example.com"
    )
  })

  it("enables, disables and revokes the active token", async () => {
    mockGetActiveMcpToken.mockResolvedValue(tokenRecord)
    mockSetMcpTokenEnabled.mockResolvedValue({
      ...tokenRecord,
      isEnabled: false,
    })
    mockRevokeMcpToken.mockResolvedValue({
      ...tokenRecord,
      isEnabled: false,
      revokedAt: new Date(),
    })

    const patchRequest = new NextRequest(
      "http://localhost:3000/api/mcp/admin/token",
      { method: "PATCH", body: JSON.stringify({ isEnabled: false }) }
    )
    const patchResponse = await PATCH(patchRequest)
    expect(patchResponse.status).toBe(200)
    expect(mockSetMcpTokenEnabled).toHaveBeenCalledWith("tok-1", false)

    const deleteRequest = new NextRequest(
      "http://localhost:3000/api/mcp/admin/token",
      { method: "DELETE" }
    )
    const deleteResponse = await DELETE(deleteRequest)
    expect(deleteResponse.status).toBe(200)
    expect(mockRevokeMcpToken).toHaveBeenCalledWith("tok-1")
  })

  it("returns 404 when there is no active token to update", async () => {
    mockGetActiveMcpToken.mockResolvedValue(null)
    const request = new NextRequest("http://localhost:3000/api/mcp/admin/token", {
      method: "PATCH",
      body: JSON.stringify({ isEnabled: true }),
    })
    const response = await PATCH(request)
    expect(response.status).toBe(404)
  })
})

describe("/api/mcp/admin/stats", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockAuth.mockResolvedValue(adminSession)
  })

  it("returns stats for administrators only", async () => {
    mockAuth.mockResolvedValue({ user: { id: "u1", role: "user" } })
    const unauthorized = await GET_STATS(
      new NextRequest("http://localhost:3000/api/mcp/admin/stats")
    )
    expect(unauthorized.status).toBe(401)

    mockAuth.mockResolvedValue(adminSession)
    mockListStats.mockResolvedValue([
      { id: "s1", userId: "u1", tool: "search_prompts", count: 3 },
    ])
    const response = await GET_STATS(
      new NextRequest("http://localhost:3000/api/mcp/admin/stats")
    )
    const data = await response.json()
    expect(response.status).toBe(200)
    expect(data.data).toHaveLength(1)
  })
})
