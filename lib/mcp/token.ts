import { createHash, randomBytes } from "node:crypto"
import { prisma } from "@/lib/prisma"

export class McpAuthError extends Error {
  readonly status: number

  constructor(status = 401) {
    super("Unauthorized")
    this.name = "McpAuthError"
    this.status = status
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function hashMcpToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex")
}

export function generateRawMcpToken(): string {
  return randomBytes(32).toString("base64url")
}

export function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization")
  if (!header) return null
  const match = /^Bearer\s+(.+)$/i.exec(header.trim())
  const token = match?.[1]?.trim()
  return token ? token : null
}

export function extractMcpEmail(request: Request): string | null {
  const raw = request.headers.get("x-mcp-email")
  if (!raw) return null
  const email = normalizeEmail(raw)
  return email.length > 0 ? email : null
}

export type McpTokenMetadata = {
  id: string
  ownerEmail: string
  isEnabled: boolean
  revokedAt: Date | null
  lastUsedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

const tokenMetadataSelect = {
  id: true,
  ownerEmail: true,
  isEnabled: true,
  revokedAt: true,
  lastUsedAt: true,
  createdAt: true,
  updatedAt: true,
} as const

export async function getActiveMcpToken(): Promise<McpTokenMetadata | null> {
  return prisma.mcpToken.findFirst({
    where: { revokedAt: null },
    orderBy: { createdAt: "desc" },
    select: tokenMetadataSelect,
  })
}

export async function rotateMcpToken(
  createdByUserId: string,
  ownerEmail: string
): Promise<{ token: string; record: McpTokenMetadata }> {
  const rawToken = generateRawMcpToken()
  const tokenHash = hashMcpToken(rawToken)
  const normalizedEmail = normalizeEmail(ownerEmail)

  const record = await prisma.$transaction(async (tx) => {
    await tx.mcpToken.updateMany({
      where: { revokedAt: null },
      data: { isEnabled: false, revokedAt: new Date() },
    })
    return tx.mcpToken.create({
      data: {
        tokenHash,
        ownerEmail: normalizedEmail,
        createdByUserId,
      },
      select: tokenMetadataSelect,
    })
  })

  return { token: rawToken, record }
}

export async function setMcpTokenEnabled(
  id: string,
  isEnabled: boolean
): Promise<McpTokenMetadata> {
  return prisma.mcpToken.update({
    where: { id },
    data: { isEnabled },
    select: tokenMetadataSelect,
  })
}

export async function revokeMcpToken(id: string): Promise<McpTokenMetadata> {
  return prisma.mcpToken.update({
    where: { id },
    data: { isEnabled: false, revokedAt: new Date() },
    select: tokenMetadataSelect,
  })
}

export type McpAuthContext = {
  user: {
    id: string
    email: string
    name: string | null
    role: string
  }
  token: {
    id: string
    ownerEmail: string
  }
}

export async function authenticateMcpRequest(
  request: Request
): Promise<McpAuthContext> {
  const rawToken = extractBearerToken(request)
  const email = extractMcpEmail(request)
  if (!rawToken || !email) {
    throw new McpAuthError(401)
  }

  const token = await prisma.mcpToken.findUnique({
    where: { tokenHash: hashMcpToken(rawToken) },
    select: {
      id: true,
      ownerEmail: true,
      isEnabled: true,
      revokedAt: true,
    },
  })

  if (
    !token ||
    !token.isEnabled ||
    token.revokedAt !== null ||
    normalizeEmail(token.ownerEmail) !== email
  ) {
    throw new McpAuthError(401)
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      mcpAccess: true,
    },
  })

  if (!user || !user.isActive || !user.mcpAccess) {
    throw new McpAuthError(401)
  }

  await prisma.mcpToken.update({
    where: { id: token.id },
    data: { lastUsedAt: new Date() },
  })

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    token: { id: token.id, ownerEmail: token.ownerEmail },
  }
}
