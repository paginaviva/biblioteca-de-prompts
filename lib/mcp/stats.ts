import { prisma } from "@/lib/prisma"

export async function recordMcpUsage(
  userId: string,
  tool: string
): Promise<void> {
  try {
    const now = new Date()
    await prisma.mcpUsageStat.upsert({
      where: { userId_tool: { userId, tool } },
      create: { userId, tool, count: 1, lastUsedAt: now },
      update: { count: { increment: 1 }, lastUsedAt: now },
    })
  } catch {
    console.error("Failed to record MCP usage")
  }
}

export async function listMcpUsageStats() {
  return prisma.mcpUsageStat.findMany({
    orderBy: [{ count: "desc" }, { tool: "asc" }],
    include: {
      user: {
        select: { id: true, name: true, email: true },
      },
    },
  })
}
