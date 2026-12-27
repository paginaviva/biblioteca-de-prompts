/**
 * @jest-environment node
 */

jest.mock("@/lib/prisma", () => ({
  prisma: { mcpRateLimit: { upsert: jest.fn() } },
}))

import { prisma } from "@/lib/prisma"

const mockUpsert = (prisma as unknown as { mcpRateLimit: { upsert: jest.Mock } })
  .mcpRateLimit.upsert

import { enforceMcpRateLimit, McpRateLimitError } from "@/lib/mcp/rate-limit"

describe("MCP rate limiting", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    delete process.env.MCP_RATE_LIMIT_MAX_1
    delete process.env.MCP_RATE_LIMIT_MAX_2
  })

  it("allows requests below both windows for token and IP", async () => {
    mockUpsert.mockResolvedValue({ count: 1 })

    await expect(
      enforceMcpRateLimit({
        tokenId: "tok-1",
        ip: "1.2.3.4",
        now: new Date("2026-12-26T10:00:00Z"),
      })
    ).resolves.toBeUndefined()

    // Two keys (token + IP) x two windows = 4 upserts
    expect(mockUpsert).toHaveBeenCalledTimes(4)
  })

  it("rejects when the per-minute window is exceeded", async () => {
    mockUpsert.mockResolvedValue({ count: 81 })

    await expect(
      enforceMcpRateLimit({
        tokenId: "tok-1",
        ip: "1.2.3.4",
        now: new Date("2026-12-26T10:00:00Z"),
      })
    ).rejects.toBeInstanceOf(McpRateLimitError)
  })

  it("rejects when the five-minute window is exceeded", async () => {
    mockUpsert
      .mockResolvedValueOnce({ count: 1 }) // token 60s
      .mockResolvedValueOnce({ count: 1 }) // token 300s
      .mockResolvedValueOnce({ count: 1 }) // ip 60s
      .mockResolvedValueOnce({ count: 301 }) // ip 300s

    await expect(
      enforceMcpRateLimit({
        tokenId: "tok-1",
        ip: "1.2.3.4",
        now: new Date("2026-12-26T10:00:00Z"),
      })
    ).rejects.toBeInstanceOf(McpRateLimitError)
  })

  it("uses window start aligned to the configured window", async () => {
    mockUpsert.mockResolvedValue({ count: 1 })

    await enforceMcpRateLimit({
      tokenId: "tok-1",
      ip: "1.2.3.4",
      now: new Date("2026-12-26T10:00:37Z"),
    })

    const firstCall = mockUpsert.mock.calls[0][0]
    expect(firstCall.create.windowStart.toISOString()).toBe(
      "2026-12-26T10:00:00.000Z"
    )
    expect(firstCall.create.windowSeconds).toBe(60)
    expect(firstCall.where.key_windowSeconds_windowStart.key).toBe("token:tok-1")
  })
})
