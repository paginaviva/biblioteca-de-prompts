import { createMcpHandler } from "mcp-handler"
import { NextRequest, NextResponse } from "next/server"
import { extractClientIp } from "@/lib/auth-security"
import { getMcpConfig } from "@/lib/mcp-config"
import { enforceMcpRateLimit, McpRateLimitError } from "@/lib/mcp/rate-limit"
import {
  authenticateMcpRequest,
  McpAuthError,
} from "@/lib/mcp/token"
import { registerMcpTools } from "@/lib/mcp/tools"
import { APP_VERSION } from "@/lib/version"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 300

function unauthorizedResponse() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
}

function rateLimitedResponse() {
  return NextResponse.json({ error: "Too many requests" }, { status: 429 })
}

async function handleMcpRequest(request: NextRequest): Promise<Response> {
  let auth
  try {
    auth = await authenticateMcpRequest(request)
  } catch (error) {
    if (error instanceof McpAuthError) {
      return unauthorizedResponse()
    }
    console.error("MCP authentication failed")
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    await enforceMcpRateLimit({
      tokenId: auth.token.id,
      ip: extractClientIp(request.headers),
    })
  } catch (error) {
    if (error instanceof McpRateLimitError) {
      return rateLimitedResponse()
    }
    console.error("MCP rate limit check failed")
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 })
  }

  const config = getMcpConfig()
  const handler = createMcpHandler(
    (server) => {
      registerMcpTools(server, auth)
    },
    {
      serverInfo: {
        name: config.serverName,
        version: APP_VERSION,
      },
    }
  )

  return handler(request)
}

export async function GET(request: NextRequest) {
  return handleMcpRequest(request)
}

export async function POST(request: NextRequest) {
  return handleMcpRequest(request)
}

export async function DELETE(request: NextRequest) {
  return handleMcpRequest(request)
}
