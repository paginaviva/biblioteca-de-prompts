/**
 * @jest-environment node
 */

import {
  isAuthenticatedApiPath,
  isRestApiAllowed,
} from "@/lib/api-access"

describe("API access path rules", () => {
  it("protects REST API routes with the session guard", () => {
    expect(isAuthenticatedApiPath("/api/prompts")).toBe(true)
    expect(isAuthenticatedApiPath("/api/prompts/abc")).toBe(true)
    expect(isAuthenticatedApiPath("/api/users")).toBe(true)
    expect(isAuthenticatedApiPath("/api/mcp/admin/token")).toBe(true)
  })

  it("exempts public and MCP-authenticated paths", () => {
    expect(isAuthenticatedApiPath("/api/auth/signin")).toBe(false)
    expect(isAuthenticatedApiPath("/api/auth/register")).toBe(false)
    expect(isAuthenticatedApiPath("/api/version")).toBe(false)
    expect(isAuthenticatedApiPath("/api/mcp")).toBe(false)
    expect(isAuthenticatedApiPath("/api/mcp/")).toBe(false)
    expect(isAuthenticatedApiPath("/prompts")).toBe(false)
  })

  it("only disables REST API access when the flag is explicitly false", () => {
    expect(isRestApiAllowed(true)).toBe(true)
    expect(isRestApiAllowed(undefined)).toBe(true)
    expect(isRestApiAllowed(null)).toBe(true)
    expect(isRestApiAllowed(false)).toBe(false)
  })
})
