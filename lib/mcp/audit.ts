import { prisma } from "@/lib/prisma"

export type McpAuditEntry = {
  tool: string
  action?: string
  userId?: string
  tokenId?: string
  promptId?: string
  success: boolean
  errorCode?: string
}

export async function recordMcpAudit(entry: McpAuditEntry): Promise<void> {
  try {
    await prisma.mcpAuditLog.create({
      data: {
        tool: entry.tool,
        action: entry.action,
        userId: entry.userId,
        tokenId: entry.tokenId,
        promptId: entry.promptId,
        success: entry.success,
        errorCode: entry.errorCode,
      },
    })
  } catch {
    // Audit failures must never leak details or break the operation.
    console.error("Failed to record MCP audit entry")
  }
}
