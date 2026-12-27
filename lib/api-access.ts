export function isAuthenticatedApiPath(pathname: string): boolean {
  if (!pathname.startsWith("/api")) return false
  if (pathname.startsWith("/api/auth")) return false
  if (pathname === "/api/version") return false
  // The MCP endpoint authenticates with its own Bearer token; its admin
  // routes (/api/mcp/admin/*) stay behind the session and REST guard.
  if (pathname === "/api/mcp" || pathname === "/api/mcp/") return false
  return true
}

export function isRestApiAllowed(restApiAccess?: boolean | null): boolean {
  return restApiAccess !== false
}
