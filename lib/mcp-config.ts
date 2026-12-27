const DEFAULT_WINDOW_1_SECONDS = 60
const DEFAULT_MAX_1 = 80
const DEFAULT_WINDOW_2_SECONDS = 300
const DEFAULT_MAX_2 = 300
const DEFAULT_SERVER_NAME = "prompt-library"

function positiveInt(name: string, fallback: number): number {
  const raw = process.env[name]
  if (!raw) return fallback
  const parsed = Number(raw)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}

export type McpConfig = {
  serverName: string
  rateLimitWindows: Array<{ seconds: number; max: number }>
}

export function getMcpConfig(): McpConfig {
  return {
    serverName: process.env.MCP_SERVER_NAME || DEFAULT_SERVER_NAME,
    rateLimitWindows: [
      {
        seconds: positiveInt(
          "MCP_RATE_LIMIT_WINDOW_1_SECONDS",
          DEFAULT_WINDOW_1_SECONDS
        ),
        max: positiveInt("MCP_RATE_LIMIT_MAX_1", DEFAULT_MAX_1),
      },
      {
        seconds: positiveInt(
          "MCP_RATE_LIMIT_WINDOW_2_SECONDS",
          DEFAULT_WINDOW_2_SECONDS
        ),
        max: positiveInt("MCP_RATE_LIMIT_MAX_2", DEFAULT_MAX_2),
      },
    ],
  }
}
