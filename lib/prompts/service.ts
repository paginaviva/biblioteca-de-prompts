import { Prisma } from "@prisma/client"
import { prisma, PROMPT_INCLUDES } from "@/lib/prisma"
import { enrichWithParentCategories } from "@/lib/category-utils"
import { PromptDomainError } from "./errors"
import {
  collectCategoryIds,
  getTaxonomyCatalog,
  resolvePromptTaxonomies,
  validateRelationIds,
} from "./catalogs"
import {
  serializePromptDetail,
  serializePromptSummary,
  type PromptWithRelations,
} from "./serializers"
import type {
  CreatePromptInput,
  SearchPromptsInput,
  UpdatePromptInput,
} from "./schemas"

const PROMPT_WRITE_INCLUDES = {
  ...PROMPT_INCLUDES,
  user: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
} satisfies Prisma.PromptInclude

type PromptWriteResult = Prisma.PromptGetPayload<{
  include: typeof PROMPT_WRITE_INCLUDES
}>

const FREE_TEXT_FIELDS = [
  "title",
  "description",
  "body",
  "prePrompt",
  "manualDeUso",
] as const

function taxonomySearchConditions(
  word: string
): Prisma.PromptWhereInput[] {
  const contains = { contains: word, mode: "insensitive" as const }
  return [
    { categories: { some: { category: { name: contains } } } },
    { tags: { some: { tag: { name: contains } } } },
    { platforms: { some: { platform: { name: contains } } } },
    { modelHints: { some: { modelHint: { name: contains } } } },
    { useCases: { some: { useCase: { name: contains } } } },
    { clientProjects: { some: { clientProject: { name: contains } } } },
  ]
}

function buildPromptWhere(
  userId: string,
  input: SearchPromptsInput,
  resolved: { type?: string; status?: string; language?: string }
): Prisma.PromptWhereInput {
  const and: Prisma.PromptWhereInput[] = [
    { OR: [{ userId }, { isShared: true }] },
  ]

  const words = input.query?.trim().split(/\s+/).filter(Boolean) ?? []
  for (const word of words) {
    and.push({
      OR: [
        ...FREE_TEXT_FIELDS.map((field) => ({
          [field]: { contains: word, mode: "insensitive" as const },
        })),
        ...taxonomySearchConditions(word),
      ],
    })
  }

  if (resolved.type) and.push({ type: resolved.type })
  if (resolved.status) and.push({ status: resolved.status })
  if (resolved.language) and.push({ language: resolved.language })
  if (input.isFavorite !== undefined) and.push({ isFavorite: input.isFavorite })
  if (input.isShared !== undefined) and.push({ isShared: input.isShared })

  for (const id of input.categoryIds ?? []) {
    and.push({ categories: { some: { categoryId: id } } })
  }
  for (const id of input.tagIds ?? []) {
    and.push({ tags: { some: { tagId: id } } })
  }
  for (const id of input.platformIds ?? []) {
    and.push({ platforms: { some: { platformId: id } } })
  }
  for (const id of input.modelHintIds ?? []) {
    and.push({ modelHints: { some: { modelHintId: id } } })
  }
  for (const id of input.useCaseIds ?? []) {
    and.push({ useCases: { some: { useCaseId: id } } })
  }
  for (const id of input.clientProjectIds ?? []) {
    and.push({ clientProjects: { some: { clientProjectId: id } } })
  }

  return { AND: and }
}

export async function createPromptForUser(
  userId: string,
  input: CreatePromptInput
): Promise<PromptWriteResult> {
  const resolved = await resolvePromptTaxonomies({
    type: input.type,
    status: input.status,
    language: input.language,
  })

  const categoryIds = collectCategoryIds(input)
  await validateRelationIds({ ...input, categoryIds })
  const enrichedCategoryIds = await enrichWithParentCategories(categoryIds)

  const {
    categoryId: _categoryId,
    categoryIds: _categoryIds,
    tagIds,
    platformIds,
    clientProjectIds,
    useCaseIds,
    modelHintIds,
    ...promptData
  } = input
  void _categoryId
  void _categoryIds

  return prisma.prompt.create({
    data: {
      ...promptData,
      ...resolved,
      userId,
      tags: tagIds?.length
        ? { create: tagIds.map((tagId) => ({ tagId })) }
        : undefined,
      categories: enrichedCategoryIds?.length
        ? {
            create: enrichedCategoryIds.map((categoryId) => ({ categoryId })),
          }
        : undefined,
      platforms: platformIds?.length
        ? { create: platformIds.map((platformId) => ({ platformId })) }
        : undefined,
      clientProjects: clientProjectIds?.length
        ? {
            create: clientProjectIds.map((clientProjectId) => ({
              clientProjectId,
            })),
          }
        : undefined,
      useCases: useCaseIds?.length
        ? { create: useCaseIds.map((useCaseId) => ({ useCaseId })) }
        : undefined,
      modelHints: modelHintIds?.length
        ? { create: modelHintIds.map((modelHintId) => ({ modelHintId })) }
        : undefined,
    },
    include: PROMPT_WRITE_INCLUDES,
  })
}

export async function searchPromptsForUser(
  userId: string,
  input: SearchPromptsInput
): Promise<{
  items: Array<ReturnType<typeof serializePromptSummary>>
  total: number
  limit: number
  offset: number
}> {
  const resolved = await resolvePromptTaxonomies({
    type: input.type,
    status: input.status,
    language: input.language,
  })
  const where = buildPromptWhere(userId, input, resolved)

  const [total, prompts] = await Promise.all([
    prisma.prompt.count({ where }),
    prisma.prompt.findMany({
      where,
      include: PROMPT_INCLUDES,
      orderBy: { updatedAt: "desc" },
      take: input.limit,
      skip: input.offset,
    }),
  ])

  return {
    items: (prompts as PromptWithRelations[]).map((prompt) =>
      serializePromptSummary(prompt, userId)
    ),
    total,
    limit: input.limit,
    offset: input.offset,
  }
}

export async function findPromptForUser(
  userId: string,
  id: string
): Promise<PromptWithRelations> {
  let prompt = await prisma.prompt.findUnique({
    where: { id, userId },
    include: PROMPT_INCLUDES,
  })

  if (!prompt) {
    prompt = await prisma.prompt.findUnique({
      where: { id, isShared: true },
      include: PROMPT_INCLUDES,
    })
  }

  if (!prompt) {
    throw new PromptDomainError("promptNotFound", 404)
  }

  return prompt as PromptWithRelations
}

export async function getPromptForUser(
  userId: string,
  id: string
): Promise<ReturnType<typeof serializePromptDetail>> {
  const prompt = await findPromptForUser(userId, id)
  return serializePromptDetail(prompt, userId)
}

export async function updatePromptForUser(
  userId: string,
  id: string,
  input: UpdatePromptInput,
  options: { requireVersion?: boolean; expectedVersion?: number } = {}
): Promise<PromptWriteResult> {
  const current = await prisma.prompt.findUnique({
    where: { id },
    select: { userId: true, version: true },
  })

  if (!current || current.userId !== userId) {
    throw new PromptDomainError("promptNotFound", 404)
  }

  if (
    options.requireVersion &&
    current.version !== options.expectedVersion
  ) {
    throw new PromptDomainError("versionConflict", 409)
  }

  const resolved = await resolvePromptTaxonomies({
    type: input.type,
    status: input.status,
    language: input.language,
  })

  const categoryIds = collectCategoryIds(input)
  await validateRelationIds({ ...input, categoryIds })
  const enrichedCategoryIds = await enrichWithParentCategories(categoryIds)

  const {
    categoryId: _categoryId,
    categoryIds: _categoryIds,
    tagIds,
    platformIds,
    clientProjectIds,
    useCaseIds,
    modelHintIds,
    ...promptData
  } = input
  void _categoryId
  void _categoryIds

  const version = options.requireVersion
    ? (promptData.version ?? (current.version + 1))
    : promptData.version

  // Only replace an N:M relation group when its field is present in the
  // update; omitted fields keep the existing relations.
  return prisma.$transaction(async (tx) => {
    if (tagIds !== undefined) {
      await tx.promptTag.deleteMany({ where: { promptId: id } })
    }
    if (categoryIds !== undefined) {
      await tx.promptCategory.deleteMany({ where: { promptId: id } })
    }
    if (platformIds !== undefined) {
      await tx.promptPlatform.deleteMany({ where: { promptId: id } })
    }
    if (clientProjectIds !== undefined) {
      await tx.promptClientProject.deleteMany({ where: { promptId: id } })
    }
    if (useCaseIds !== undefined) {
      await tx.promptUseCase.deleteMany({ where: { promptId: id } })
    }
    if (modelHintIds !== undefined) {
      await tx.promptModelHint.deleteMany({ where: { promptId: id } })
    }

    return tx.prompt.update({
      where: { id },
      data: {
        ...promptData,
        ...resolved,
        ...(version !== undefined ? { version } : {}),
        ...(tagIds?.length
          ? { tags: { create: tagIds.map((tagId) => ({ tagId })) } }
          : {}),
        ...(enrichedCategoryIds?.length
          ? {
              categories: {
                create: enrichedCategoryIds.map((categoryId) => ({
                  categoryId,
                })),
              },
            }
          : {}),
        ...(platformIds?.length
          ? {
              platforms: {
                create: platformIds.map((platformId) => ({ platformId })),
              },
            }
          : {}),
        ...(clientProjectIds?.length
          ? {
              clientProjects: {
                create: clientProjectIds.map((clientProjectId) => ({
                  clientProjectId,
                })),
              },
            }
          : {}),
        ...(useCaseIds?.length
          ? {
              useCases: {
                create: useCaseIds.map((useCaseId) => ({ useCaseId })),
              },
            }
          : {}),
        ...(modelHintIds?.length
          ? {
              modelHints: {
                create: modelHintIds.map((modelHintId) => ({ modelHintId })),
              },
            }
          : {}),
      },
      include: PROMPT_WRITE_INCLUDES,
    })
  })
}

export async function deletePromptForUser(
  userId: string,
  id: string
): Promise<void> {
  const prompt = await prisma.prompt.findUnique({
    where: { id },
    select: { userId: true },
  })

  if (!prompt || prompt.userId !== userId) {
    throw new PromptDomainError("promptNotFound", 404)
  }

  await prisma.prompt.delete({ where: { id } })
}

export async function listTaxonomies() {
  return getTaxonomyCatalog()
}
