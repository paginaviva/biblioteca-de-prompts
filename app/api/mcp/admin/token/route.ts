import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { z } from "zod"
import { getTranslations } from "next-intl/server"
import { getLocaleFromRequest } from "@/lib/locale"
import {
  getActiveMcpToken,
  normalizeEmail,
  revokeMcpToken,
  rotateMcpToken,
  setMcpTokenEnabled,
} from "@/lib/mcp/token"
import { recordMcpAudit } from "@/lib/mcp/audit"

const generateSchema = z.object({
  email: z.string().trim().email(),
})

const toggleSchema = z.object({
  isEnabled: z.boolean(),
})

async function requireAdmin(): Promise<boolean> {
  const session = await auth()
  return Boolean(session?.user?.id && session.user.role === "admin")
}

export async function GET(request: NextRequest) {
  const locale = getLocaleFromRequest(request)
  const t = await getTranslations({ locale, namespace: "Api" })

  try {
    if (!(await requireAdmin())) {
      return NextResponse.json({ error: t("unauthorized") }, { status: 401 })
    }

    const token = await getActiveMcpToken()
    return NextResponse.json({
      data: { configured: Boolean(token), token },
      success: true,
    })
  } catch {
    return NextResponse.json(
      { error: t("internalServerError") },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const locale = getLocaleFromRequest(request)
  const t = await getTranslations({ locale, namespace: "Api" })

  try {
    const session = await auth()
    if (!session?.user?.id || session.user.role !== "admin") {
      return NextResponse.json({ error: t("unauthorized") }, { status: 401 })
    }

    const body = await request.json().catch(() => null)
    if (!body) {
      return NextResponse.json({ error: t("invalidInput") }, { status: 400 })
    }

    const { email } = generateSchema.parse(body)
    const normalizedEmail = normalizeEmail(email)

    const owner = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, role: true, isActive: true },
    })

    if (!owner || !owner.isActive || owner.role !== "admin") {
      return NextResponse.json(
        { error: t("mcpInvalidOwner") },
        { status: 400 }
      )
    }

    const { token, record } = await rotateMcpToken(
      session.user.id,
      normalizedEmail
    )

    await recordMcpAudit({
      tool: "admin",
      action: "token_generate",
      userId: session.user.id,
      tokenId: record.id,
      success: true,
    })

    return NextResponse.json(
      { data: { tokenValue: token, record }, success: true },
      { status: 201 }
    )
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: t("invalidInput"), details: error.issues },
        { status: 400 }
      )
    }
    console.error("Error generating MCP token")
    return NextResponse.json(
      { error: t("internalServerError") },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  const locale = getLocaleFromRequest(request)
  const t = await getTranslations({ locale, namespace: "Api" })

  try {
    const session = await auth()
    if (!session?.user?.id || session.user.role !== "admin") {
      return NextResponse.json({ error: t("unauthorized") }, { status: 401 })
    }

    const body = await request.json().catch(() => null)
    if (!body) {
      return NextResponse.json({ error: t("invalidInput") }, { status: 400 })
    }

    const { isEnabled } = toggleSchema.parse(body)
    const current = await getActiveMcpToken()
    if (!current) {
      return NextResponse.json(
        { error: t("mcpTokenNotFound") },
        { status: 404 }
      )
    }

    const record = await setMcpTokenEnabled(current.id, isEnabled)
    await recordMcpAudit({
      tool: "admin",
      action: isEnabled ? "token_enable" : "token_disable",
      userId: session.user.id,
      tokenId: record.id,
      success: true,
    })

    return NextResponse.json({ data: { token: record }, success: true })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: t("invalidInput"), details: error.issues },
        { status: 400 }
      )
    }
    console.error("Error updating MCP token")
    return NextResponse.json(
      { error: t("internalServerError") },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  const locale = getLocaleFromRequest(request)
  const t = await getTranslations({ locale, namespace: "Api" })

  try {
    const session = await auth()
    if (!session?.user?.id || session.user.role !== "admin") {
      return NextResponse.json({ error: t("unauthorized") }, { status: 401 })
    }

    const current = await getActiveMcpToken()
    if (!current) {
      return NextResponse.json(
        { error: t("mcpTokenNotFound") },
        { status: 404 }
      )
    }

    const record = await revokeMcpToken(current.id)
    await recordMcpAudit({
      tool: "admin",
      action: "token_revoke",
      userId: session.user.id,
      tokenId: record.id,
      success: true,
    })

    return NextResponse.json({ data: { token: record }, success: true })
  } catch {
    console.error("Error revoking MCP token")
    return NextResponse.json(
      { error: t("internalServerError") },
      { status: 500 }
    )
  }
}
