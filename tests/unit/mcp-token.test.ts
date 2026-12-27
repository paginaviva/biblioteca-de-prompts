/**
 * @jest-environment node
 */

jest.mock("@/lib/prisma", () => ({
  prisma: {
    mcpToken: {
      findUnique: jest.fn(),
      update: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}))

import { prisma } from "@/lib/prisma"

const mockPrisma = prisma as unknown as {
  mcpToken: {
    findUnique: jest.Mock
    update: jest.Mock
    findFirst: jest.Mock
    updateMany: jest.Mock
    create: jest.Mock
  }
  user: { findUnique: jest.Mock }
  $transaction: jest.Mock
}

import {
  authenticateMcpRequest,
  extractBearerToken,
  extractMcpEmail,
  generateRawMcpToken,
  getActiveMcpToken,
  hashMcpToken,
  McpAuthError,
  normalizeEmail,
  revokeMcpToken,
  rotateMcpToken,
  setMcpTokenEnabled,
} from "@/lib/mcp/token"

function makeRequest(headers: Record<string, string>) {
  return new Request("http://localhost:3000/api/mcp", {
    method: "POST",
    headers,
  })
}

describe("MCP token utilities", () => {
  beforeEach(() => jest.clearAllMocks())

  it("generates high-entropy tokens and hashes them deterministically", () => {
    const a = generateRawMcpToken()
    const b = generateRawMcpToken()
    expect(a).not.toBe(b)
    expect(a.length).toBeGreaterThanOrEqual(43)
    expect(hashMcpToken(a)).toHaveLength(64)
    expect(hashMcpToken(a)).toBe(hashMcpToken(a))
  })

  it("normalizes emails and extracts bearer and email headers", () => {
    expect(normalizeEmail("  Admin@Example.COM ")).toBe("admin@example.com")
    const request = makeRequest({
      authorization: "Bearer abc.def",
      "x-mcp-email": " Admin@Example.com ",
    })
    expect(extractBearerToken(request)).toBe("abc.def")
    expect(extractMcpEmail(request)).toBe("admin@example.com")
    expect(extractBearerToken(makeRequest({}))).toBeNull()
    expect(extractMcpEmail(makeRequest({}))).toBeNull()
    expect(
      extractBearerToken(makeRequest({ authorization: "Basic abc" }))
    ).toBeNull()
  })

  it("authenticates a valid enabled token for an active user with MCP access", async () => {
    mockPrisma.mcpToken.findUnique.mockResolvedValue({
      id: "tok-1",
      ownerEmail: "admin@example.com",
      isEnabled: true,
      revokedAt: null,
    })
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "u1",
      email: "admin@example.com",
      name: "Admin",
      role: "admin",
      isActive: true,
      mcpAccess: true,
    })
    mockPrisma.mcpToken.update.mockResolvedValue({})

    const result = await authenticateMcpRequest(
      makeRequest({
        authorization: "Bearer raw-token",
        "x-mcp-email": "ADMIN@example.com",
      })
    )

    expect(result.user.id).toBe("u1")
    expect(result.token.id).toBe("tok-1")
    expect(mockPrisma.mcpToken.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tokenHash: hashMcpToken("raw-token") },
      })
    )
    expect(mockPrisma.mcpToken.update).toHaveBeenCalled()
  })

  it("rejects missing headers and mismatched credentials", async () => {
    await expect(authenticateMcpRequest(makeRequest({}))).rejects.toBeInstanceOf(
      McpAuthError
    )

    mockPrisma.mcpToken.findUnique.mockResolvedValue({
      id: "tok-1",
      ownerEmail: "admin@example.com",
      isEnabled: true,
      revokedAt: null,
    })
    await expect(
      authenticateMcpRequest(
        makeRequest({
          authorization: "Bearer raw-token",
          "x-mcp-email": "other@example.com",
        })
      )
    ).rejects.toBeInstanceOf(McpAuthError)
    expect(mockPrisma.user.findUnique).not.toHaveBeenCalled()
  })

  it("rejects disabled or revoked tokens", async () => {
    mockPrisma.mcpToken.findUnique.mockResolvedValue({
      id: "tok-1",
      ownerEmail: "admin@example.com",
      isEnabled: false,
      revokedAt: null,
    })
    await expect(
      authenticateMcpRequest(
        makeRequest({
          authorization: "Bearer raw-token",
          "x-mcp-email": "admin@example.com",
        })
      )
    ).rejects.toBeInstanceOf(McpAuthError)

    mockPrisma.mcpToken.findUnique.mockResolvedValue({
      id: "tok-1",
      ownerEmail: "admin@example.com",
      isEnabled: true,
      revokedAt: new Date(),
    })
    await expect(
      authenticateMcpRequest(
        makeRequest({
          authorization: "Bearer raw-token",
          "x-mcp-email": "admin@example.com",
        })
      )
    ).rejects.toBeInstanceOf(McpAuthError)
  })

  it("rejects inactive users and users without MCP access", async () => {
    mockPrisma.mcpToken.findUnique.mockResolvedValue({
      id: "tok-1",
      ownerEmail: "admin@example.com",
      isEnabled: true,
      revokedAt: null,
    })

    for (const user of [
      {
        id: "u1",
        email: "admin@example.com",
        name: "Admin",
        role: "admin",
        isActive: false,
        mcpAccess: true,
      },
      {
        id: "u1",
        email: "admin@example.com",
        name: "Admin",
        role: "admin",
        isActive: true,
        mcpAccess: false,
      },
      null,
    ]) {
      mockPrisma.user.findUnique.mockResolvedValue(user)
      await expect(
        authenticateMcpRequest(
          makeRequest({
            authorization: "Bearer raw-token",
            "x-mcp-email": "admin@example.com",
          })
        )
      ).rejects.toBeInstanceOf(McpAuthError)
    }
  })
})

describe("MCP token administration helpers", () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it("rotates the token revoking previous active tokens and stores only the hash", async () => {
    const tx = {
      mcpToken: {
        updateMany: jest.fn(),
        create: jest.fn(async ({ data }) => ({
          id: "tok-2",
          ownerEmail: data.ownerEmail,
          isEnabled: true,
          revokedAt: null,
          lastUsedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
      },
    }
    mockPrisma.$transaction.mockImplementation(async (fn: (t: typeof tx) => Promise<unknown>) =>
      fn(tx)
    )

    const result = await rotateMcpToken("admin-1", " Admin@Example.com ")

    expect(result.token.length).toBeGreaterThanOrEqual(43)
    expect(tx.mcpToken.updateMany).toHaveBeenCalledWith({
      where: { revokedAt: null },
      data: expect.objectContaining({ isEnabled: false }),
    })
    const createArg = tx.mcpToken.create.mock.calls[0][0]
    expect(createArg.data.tokenHash).toBe(hashMcpToken(result.token))
    expect(createArg.data.tokenHash).not.toContain(result.token)
    expect(createArg.data.ownerEmail).toBe("admin@example.com")
  })

  it("gets active token, toggles and revokes it", async () => {
    mockPrisma.mcpToken.findFirst.mockResolvedValue({ id: "tok-1" })
    await expect(getActiveMcpToken()).resolves.toEqual({ id: "tok-1" })

    mockPrisma.mcpToken.update.mockResolvedValue({ id: "tok-1", isEnabled: true })
    await expect(setMcpTokenEnabled("tok-1", true)).resolves.toEqual({
      id: "tok-1",
      isEnabled: true,
    })
    expect(mockPrisma.mcpToken.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "tok-1" }, data: { isEnabled: true } })
    )

    await revokeMcpToken("tok-1")
    expect(mockPrisma.mcpToken.update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { id: "tok-1" },
        data: expect.objectContaining({ isEnabled: false }),
      })
    )
  })
})
