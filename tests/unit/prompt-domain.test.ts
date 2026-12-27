/**
 * @jest-environment node
 */

jest.mock("@/lib/prisma", () => ({
  prisma: {
    prompt: {
      create: jest.fn(),
      count: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    category: { findMany: jest.fn() },
    tag: { findMany: jest.fn() },
    platform: { findMany: jest.fn() },
    modelHint: { findMany: jest.fn() },
    useCase: { findMany: jest.fn() },
    clientProject: { findMany: jest.fn() },
    type: { findMany: jest.fn(), findFirst: jest.fn() },
    status: { findMany: jest.fn(), findFirst: jest.fn() },
    language: { findMany: jest.fn(), findFirst: jest.fn() },
    $transaction: jest.fn(),
  },
  PROMPT_INCLUDES: {
    categories: { include: { category: true } },
    tags: { include: { tag: true } },
    platforms: { include: { platform: true } },
    clientProjects: { include: { clientProject: true } },
    useCases: { include: { useCase: true } },
    modelHints: { include: { modelHint: true } },
  },
}))

import { prisma } from "@/lib/prisma"

const mockPrisma = prisma as unknown as {
  prompt: {
    create: jest.Mock
    count: jest.Mock
    findMany: jest.Mock
    findUnique: jest.Mock
    update: jest.Mock
    delete: jest.Mock
  }
  category: { findMany: jest.Mock }
  tag: { findMany: jest.Mock }
  platform: { findMany: jest.Mock }
  modelHint: { findMany: jest.Mock }
  useCase: { findMany: jest.Mock }
  clientProject: { findMany: jest.Mock }
  type: { findMany: jest.Mock; findFirst: jest.Mock }
  status: { findMany: jest.Mock; findFirst: jest.Mock }
  language: { findMany: jest.Mock; findFirst: jest.Mock }
  $transaction: jest.Mock
}

import {
  createPromptForUser,
  deletePromptForUser,
  getPromptForUser,
  listTaxonomies,
  searchPromptsForUser,
  updatePromptForUser,
} from "@/lib/prompts/service"
import { PromptDomainError } from "@/lib/prompts/errors"

function emptyRelations(overrides: Record<string, unknown> = {}) {
  return {
    id: "p1",
    title: "Prompt",
    description: null,
    body: "Body",
    prePrompt: null,
    manualDeUso: null,
    type: "USER",
    status: "DRAFT",
    language: "es",
    platform: null,
    modelHint: null,
    useCase: null,
    clientOrProject: null,
    isFavorite: false,
    isShared: false,
    version: 1,
    changelog: null,
    notes: null,
    usageCount: 0,
    lastUsedAt: null,
    userId: "u1",
    createdAt: new Date("2026-12-26"),
    updatedAt: new Date("2026-12-26"),
    categories: [],
    tags: [],
    platforms: [],
    modelHints: [],
    useCases: [],
    clientProjects: [],
    ...overrides,
  }
}

describe("prompt domain service", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockPrisma.type.findFirst.mockImplementation(async ({ where }) =>
      ["system", "user", "tool"].includes(where.OR[0].slug)
        ? { slug: where.OR[0].slug }
        : null
    )
    mockPrisma.status.findFirst.mockImplementation(async ({ where }) =>
      ["draft", "tested", "production"].includes(where.OR[0].slug)
        ? { slug: where.OR[0].slug }
        : null
    )
    mockPrisma.language.findFirst.mockImplementation(async ({ where }) =>
      ["en", "es", "zh"].includes(where.OR[0].slug)
        ? { slug: where.OR[0].slug }
        : null
    )
    mockPrisma.category.findMany.mockImplementation(
      async ({ where, select }) => {
        const ids: string[] = where?.id?.in ?? []
        if (select?.parentId) {
          return ids.map((id) => ({
            id,
            parentId: id === "child" ? "parent" : null,
          }))
        }
        return ids.map((id) => ({ id }))
      }
    )
    mockPrisma.tag.findMany.mockImplementation(async ({ where }) =>
      (where?.id?.in ?? []).map((id: string) => ({ id }))
    )
    mockPrisma.platform.findMany.mockImplementation(async ({ where }) =>
      (where?.id?.in ?? []).map((id: string) => ({ id }))
    )
    mockPrisma.modelHint.findMany.mockImplementation(async ({ where }) =>
      (where?.id?.in ?? []).map((id: string) => ({ id }))
    )
    mockPrisma.useCase.findMany.mockImplementation(async ({ where }) =>
      (where?.id?.in ?? []).map((id: string) => ({ id }))
    )
    mockPrisma.clientProject.findMany.mockImplementation(async ({ where }) =>
      (where?.id?.in ?? []).map((id: string) => ({ id }))
    )
  })

  it("normalizes catalog values and enriches parent categories on create", async () => {
    mockPrisma.prompt.create.mockResolvedValue(emptyRelations())

    await createPromptForUser("u1", {
      title: "Prompt",
      body: "Body",
      type: "user",
      status: "draft",
      language: "ES",
      isFavorite: false,
      version: 1,
      categoryIds: ["child"],
      tagIds: ["t1"],
    })

    const call = mockPrisma.prompt.create.mock.calls[0][0]
    expect(call.data).toEqual(
      expect.objectContaining({
        userId: "u1",
        type: "USER",
        status: "DRAFT",
        language: "es",
      })
    )
    expect(call.data.categories.create).toEqual(
      expect.arrayContaining([
        { categoryId: "child" },
        { categoryId: "parent" },
      ])
    )
    expect(call.data.tags.create).toEqual([{ tagId: "t1" }])
  })

  it("rejects invalid catalog values and unknown relation ids", async () => {
    mockPrisma.type.findFirst.mockResolvedValue(null)
    await expect(
      createPromptForUser("u1", {
        title: "Prompt",
        body: "Body",
        type: "invalid",
        status: "DRAFT",
        language: "es",
        isFavorite: false,
        version: 1,
      })
    ).rejects.toMatchObject({ code: "invalidTaxonomy" })

    mockPrisma.type.findFirst.mockResolvedValue({ slug: "user" })
    mockPrisma.tag.findMany.mockResolvedValue([])
    await expect(
      createPromptForUser("u1", {
        title: "Prompt",
        body: "Body",
        type: "USER",
        status: "DRAFT",
        language: "es",
        isFavorite: false,
        version: 1,
        tagIds: ["missing"],
      })
    ).rejects.toMatchObject({ code: "invalidTaxonomy" })
  })

  it("searches own and shared prompts with taxonomy names and pagination", async () => {
    mockPrisma.prompt.count.mockResolvedValue(2)
    mockPrisma.prompt.findMany.mockResolvedValue([
      emptyRelations({
        id: "p1",
        userId: "u1",
        tags: [{ tag: { id: "t1", name: "work", slug: "work" } }],
      }),
      emptyRelations({
        id: "p2",
        userId: "other",
        isShared: true,
      }),
    ])

    const result = await searchPromptsForUser("u1", {
      query: "report work",
      limit: 20,
      offset: 10,
    })

    expect(mockPrisma.prompt.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 20, skip: 10 })
    )
    const where = mockPrisma.prompt.findMany.mock.calls[0][0].where
    expect(where.AND[0]).toEqual({
      OR: [{ userId: "u1" }, { isShared: true }],
    })
    expect(where.AND[1].OR).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tags: {
            some: { tag: { name: { contains: "report", mode: "insensitive" } } },
          },
        }),
      ])
    )
    expect(where.AND[2].OR).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tags: {
            some: { tag: { name: { contains: "work", mode: "insensitive" } } },
          },
        }),
      ])
    )
    expect(result.total).toBe(2)
    expect(result.items[0].readOnly).toBe(false)
    expect(result.items[1].readOnly).toBe(true)
    expect(result.items[0].tags).toEqual([
      { id: "t1", name: "work", slug: "work" },
    ])
  })

  it("gets a shared prompt in read-only mode without touching usage", async () => {
    mockPrisma.prompt.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(emptyRelations({ userId: "other", isShared: true }))

    const prompt = await getPromptForUser("u1", "p1")

    expect(prompt.readOnly).toBe(true)
    expect(prompt.body).toBe("Body")
    expect(mockPrisma.prompt.update).not.toHaveBeenCalled()
  })

  it("throws promptNotFound when no own or shared prompt exists", async () => {
    mockPrisma.prompt.findUnique.mockResolvedValue(null)
    await expect(getPromptForUser("u1", "missing")).rejects.toBeInstanceOf(
      PromptDomainError
    )
  })

  it("rejects updates from non-owners and version conflicts", async () => {
    mockPrisma.prompt.findUnique.mockResolvedValue({
      userId: "other",
      version: 1,
    })
    await expect(
      updatePromptForUser("u1", "p1", { title: "New" })
    ).rejects.toMatchObject({ code: "promptNotFound" })

    mockPrisma.prompt.findUnique.mockResolvedValue({
      userId: "u1",
      version: 2,
    })
    await expect(
      updatePromptForUser(
        "u1",
        "p1",
        { title: "New" },
        { requireVersion: true, expectedVersion: 1 }
      )
    ).rejects.toMatchObject({ code: "versionConflict" })
  })

  it("updates a prompt with optimistic locking and increments version", async () => {
    mockPrisma.prompt.findUnique.mockResolvedValue({
      userId: "u1",
      version: 2,
    })
    const tx = {
      promptTag: { deleteMany: jest.fn() },
      promptCategory: { deleteMany: jest.fn() },
      promptPlatform: { deleteMany: jest.fn() },
      promptClientProject: { deleteMany: jest.fn() },
      promptUseCase: { deleteMany: jest.fn() },
      promptModelHint: { deleteMany: jest.fn() },
      prompt: {
        update: jest.fn().mockResolvedValue(emptyRelations({ version: 3 })),
      },
    }
    mockPrisma.$transaction.mockImplementation(
      async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx)
    )

    await updatePromptForUser(
      "u1",
      "p1",
      { title: "New title" },
      { requireVersion: true, expectedVersion: 2 }
    )

    expect(tx.prompt.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "p1" },
        data: expect.objectContaining({ title: "New title", version: 3 }),
      })
    )
  })

  it("deletes only owned prompts", async () => {
    mockPrisma.prompt.findUnique.mockResolvedValue({ userId: "other" })
    await expect(deletePromptForUser("u1", "p1")).rejects.toMatchObject({
      code: "promptNotFound",
    })
    expect(mockPrisma.prompt.delete).not.toHaveBeenCalled()

    mockPrisma.prompt.findUnique.mockResolvedValue({ userId: "u1" })
    mockPrisma.prompt.delete.mockResolvedValue({})
    await deletePromptForUser("u1", "p1")
    expect(mockPrisma.prompt.delete).toHaveBeenCalledWith({
      where: { id: "p1" },
    })
  })

  it("lists all taxonomies", async () => {
    for (const model of [
      "type",
      "status",
      "language",
      "category",
      "tag",
      "platform",
      "modelHint",
      "useCase",
      "clientProject",
    ] as const) {
      mockPrisma[model].findMany.mockResolvedValue([])
    }

    const result = await listTaxonomies()
    expect(Object.keys(result)).toEqual([
      "types",
      "statuses",
      "languages",
      "categories",
      "tags",
      "platforms",
      "modelHints",
      "useCases",
      "clientProjects",
    ])
  })
})
