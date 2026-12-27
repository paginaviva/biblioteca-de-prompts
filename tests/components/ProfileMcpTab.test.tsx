/**
 * @jest-environment jsdom
 */

import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NextIntlClientProvider } from "next-intl"
import { toast } from "sonner"
import { ProfileMcpTab } from "@/components/auth/ProfileMcpTab"
import messages from "../../messages/en-GB.json"

jest.mock("sonner", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}))

function jsonResponse(body: unknown, ok = true): Response {
  return { ok, json: jest.fn().mockResolvedValue(body) } as unknown as Response
}

function renderTab() {
  return render(
    <NextIntlClientProvider locale="en-GB" messages={messages} timeZone="UTC">
      <ProfileMcpTab />
    </NextIntlClientProvider>
  )
}

const tokenInfo = {
  id: "tok-1",
  ownerEmail: "admin@example.com",
  isEnabled: true,
  revokedAt: null,
  lastUsedAt: null,
  createdAt: "2026-12-26T10:00:00.000Z",
  updatedAt: "2026-12-26T10:00:00.000Z",
}

describe("ProfileMcpTab", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: jest.fn().mockResolvedValue(undefined) },
    })
  })

  it("loads token status and usage statistics", async () => {
    global.fetch = jest.fn(async (url: string) => {
      if (url.endsWith("/api/mcp/admin/token")) {
        return jsonResponse({ data: { configured: true, token: tokenInfo } })
      }
      if (url.endsWith("/api/mcp/admin/stats")) {
        return jsonResponse({
          data: [
            {
              id: "s1",
              userId: "u1",
              tool: "search_prompts",
              count: 4,
              lastUsedAt: "2026-12-26T11:00:00.000Z",
              user: { id: "u1", name: "Admin", email: "admin@example.com" },
            },
          ],
        })
      }
      return jsonResponse({}, false)
    }) as unknown as typeof fetch

    renderTab()

    expect(await screen.findByText("MCP integration")).toBeInTheDocument()
    expect(await screen.findByText("search_prompts")).toBeInTheDocument()
    expect(screen.getByText("admin@example.com")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Rotate token" })).toBeInTheDocument()
  })

  it("generates a token, shows it once and copies it", async () => {
    const user = userEvent.setup()
    global.fetch = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/api/mcp/admin/token") && init?.method === "POST") {
        return jsonResponse(
          { data: { tokenValue: "one-time-token", record: tokenInfo } },
          true
        )
      }
      if (url.endsWith("/api/mcp/admin/token")) {
        return jsonResponse({ data: { configured: false, token: null } })
      }
      return jsonResponse({ data: [] })
    }) as unknown as typeof fetch
    ;(global as unknown as { confirm: jest.Mock }).confirm = jest
      .fn()
      .mockReturnValue(true)
    const confirmSpy = jest.spyOn(window, "confirm").mockReturnValue(true)

    renderTab()
    await screen.findByText("MCP integration")
    await user.type(
      screen.getByLabelText("Administrator account email"),
      "admin@example.com"
    )
    await user.click(screen.getByRole("button", { name: "Generate token" }))

    expect(await screen.findByText("one-time-token")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Copy token" }))
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith("Token copied")
    })
    confirmSpy.mockRestore()
  })

  it("revokes the token after confirmation", async () => {
    const user = userEvent.setup()
    jest.spyOn(window, "confirm").mockReturnValue(true)
    global.fetch = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/api/mcp/admin/token") && init?.method === "DELETE") {
        return jsonResponse({ data: { token: tokenInfo } })
      }
      if (url.endsWith("/api/mcp/admin/token")) {
        return jsonResponse({ data: { configured: true, token: tokenInfo } })
      }
      return jsonResponse({ data: [] })
    }) as unknown as typeof fetch

    renderTab()
    await screen.findByText("MCP integration")
    await user.click(screen.getByRole("button", { name: "Revoke token" }))

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/mcp/admin/token",
        expect.objectContaining({ method: "DELETE" })
      )
    })
  })
})
