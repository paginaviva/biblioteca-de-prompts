/**
 * @jest-environment node
 */

jest.mock("next-intl/server", () => ({
  getTranslations: jest.fn(async ({ locale, namespace }: { locale: string; namespace: string }) => {
    const messages = require("../../messages/en-GB.json")
    const namespaceMessages = messages[namespace] ?? {}
    return (key: string) => namespaceMessages[key] ?? key
  }),
}))

const mockAuth = jest.fn()
jest.mock("@/lib/auth", () => ({
  auth: () => mockAuth(),
  signIn: jest.fn(),
  signOut: jest.fn(),
  handlers: {
    GET: jest.fn(),
    POST: jest.fn(),
  },
}))

jest.mock("@/lib/prisma", () => ({
  prisma: {
    prompt: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  },
}))

import { PATCH } from "@/app/api/prompts/[id]/favorite/route"
import { prisma } from "@/lib/prisma"
import { NextRequest } from "next/server"

describe("/api/prompts/[id]/favorite", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockAuth.mockResolvedValue({
      user: {
        id: "test-user-id",
        name: "Test User",
        email: "test@example.com",
        role: "user",
      },
    })
  })

  it("returns 401 without authentication", async () => {
    // Arrange
    mockAuth.mockResolvedValue(null)
    const request = new NextRequest("http://localhost:3000/api/prompts/prompt-1/favorite", {
      method: "PATCH",
      body: JSON.stringify({ isFavorite: true }),
    })

    // Act
    const response = await PATCH(request, { params: { id: "prompt-1" } })

    // Assert
    expect(response.status).toBe(401)
    expect(prisma.prompt.findFirst).not.toHaveBeenCalled()
    expect(prisma.prompt.update).not.toHaveBeenCalled()
  })

  it("returns 400 for an invalid body", async () => {
    // Arrange
    const request = new NextRequest("http://localhost:3000/api/prompts/prompt-1/favorite", {
      method: "PATCH",
      body: JSON.stringify({ isFavorite: "yes" }),
    })

    // Act
    const response = await PATCH(request, { params: { id: "prompt-1" } })

    // Assert
    expect(response.status).toBe(400)
    expect(prisma.prompt.findFirst).not.toHaveBeenCalled()
  })

  it("returns 400 when the body is missing", async () => {
    // Arrange
    const request = new NextRequest("http://localhost:3000/api/prompts/prompt-1/favorite", {
      method: "PATCH",
    })

    // Act
    const response = await PATCH(request, { params: { id: "prompt-1" } })

    // Assert
    expect(response.status).toBe(400)
  })

  it("returns 404 when the prompt belongs to another user", async () => {
    // Arrange
    ;(prisma.prompt.findFirst as jest.Mock).mockResolvedValue(null)
    const request = new NextRequest("http://localhost:3000/api/prompts/prompt-1/favorite", {
      method: "PATCH",
      body: JSON.stringify({ isFavorite: true }),
    })

    // Act
    const response = await PATCH(request, { params: { id: "prompt-1" } })

    // Assert
    expect(response.status).toBe(404)
    expect(prisma.prompt.update).not.toHaveBeenCalled()
  })

  it("updates the favorite flag only for the owner and returns the envelope", async () => {
    // Arrange
    ;(prisma.prompt.findFirst as jest.Mock).mockResolvedValue({ id: "prompt-1" })
    ;(prisma.prompt.update as jest.Mock).mockResolvedValue({
      id: "prompt-1",
      isFavorite: true,
    })
    const request = new NextRequest("http://localhost:3000/api/prompts/prompt-1/favorite", {
      method: "PATCH",
      body: JSON.stringify({ isFavorite: true }),
    })

    // Act
    const response = await PATCH(request, { params: { id: "prompt-1" } })
    const data = await response.json()

    // Assert
    expect(response.status).toBe(200)
    expect(data).toEqual({ data: { id: "prompt-1", isFavorite: true }, success: true })
    expect(prisma.prompt.findFirst).toHaveBeenCalledWith({
      where: { id: "prompt-1", userId: "test-user-id" },
      select: { id: true },
    })
    expect(prisma.prompt.update).toHaveBeenCalledWith({
      where: { id: "prompt-1" },
      data: { isFavorite: true },
      select: { id: true, isFavorite: true },
    })
  })

  it("returns 500 when the update fails", async () => {
    // Arrange
    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {})
    ;(prisma.prompt.findFirst as jest.Mock).mockResolvedValue({ id: "prompt-1" })
    ;(prisma.prompt.update as jest.Mock).mockRejectedValue(new Error("db down"))
    const request = new NextRequest("http://localhost:3000/api/prompts/prompt-1/favorite", {
      method: "PATCH",
      body: JSON.stringify({ isFavorite: false }),
    })

    // Act
    const response = await PATCH(request, { params: { id: "prompt-1" } })

    // Assert
    expect(response.status).toBe(500)
    expect(consoleSpy).toHaveBeenCalled()
    consoleSpy.mockRestore()
  })
})
