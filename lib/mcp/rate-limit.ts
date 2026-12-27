import { prisma } from "@/lib/prisma"
import { getMcpConfig } from "@/lib/mcp-config"

export class McpRateLimitError extends Error {
  readonly status = 429

  constructor() {
    super("Too many requests")
    this.name = "McpRateLimitError"
  }
}

async function incrementWindow(
  key: string,
  windowSeconds: number,
  now: Date
): Promise<number> {
  const windowMs = windowSeconds * 1000
  const windowStart = new Date(
    Math.floor(now.getTime() / windowMs) * windowMs
  )

  const row = await prisma.mcpRateLimit.upsert({
    where: {
      key_windowSeconds_windowStart: {
        key,
        windowSeconds,
        windowStart,
      },
    },
    create: { key, windowSeconds, windowStart, count: 1 },
    update: { count: { increment: 1 } },
    select: { count: true },
  })

  return row.count
}

export async function enforceMcpRateLimit(input: {
  tokenId: string
  ip: string
  now?: Date
}): Promise<void> {
  const now = input.now ?? new Date()
  const keys = [`token:${input.tokenId}`, `ip:${input.ip}`]
  const windows = getMcpConfig().rateLimitWindows

  for (const key of keys) {
    for (const window of windows) {
      const count = await incrementWindow(key, window.seconds, now)
      if (count > window.max) {
        throw new McpRateLimitError()
      }
    }
  }
}
