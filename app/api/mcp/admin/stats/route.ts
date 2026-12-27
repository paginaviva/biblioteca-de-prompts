import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { getTranslations } from "next-intl/server"
import { getLocaleFromRequest } from "@/lib/locale"
import { listMcpUsageStats } from "@/lib/mcp/stats"

export async function GET(request: NextRequest) {
  const locale = getLocaleFromRequest(request)
  const t = await getTranslations({ locale, namespace: "Api" })

  try {
    const session = await auth()
    if (!session?.user?.id || session.user.role !== "admin") {
      return NextResponse.json({ error: t("unauthorized") }, { status: 401 })
    }

    const stats = await listMcpUsageStats()
    return NextResponse.json({ data: stats, success: true })
  } catch {
    console.error("Error fetching MCP stats")
    return NextResponse.json(
      { error: t("internalServerError") },
      { status: 500 }
    )
  }
}
