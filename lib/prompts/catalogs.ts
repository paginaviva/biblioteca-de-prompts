import { prisma } from "@/lib/prisma"
import { PromptDomainError } from "./errors"

export type CatalogField = "type" | "status" | "language"

type CatalogOption = {
  id: string
  name: string
  slug: string
  parentId?: string | null
}

export async function resolveCatalogValue(
  field: CatalogField,
  value: string
): Promise<string> {
  const normalized = value.trim()
  if (!normalized) {
    throw new PromptDomainError("invalidTaxonomy", 400, { field })
  }

  const slug = normalized.toLowerCase()
  const where = {
    OR: [
      { slug },
      { name: { equals: normalized, mode: "insensitive" as const } },
    ],
  }

  let row: { slug: string } | null
  if (field === "type") {
    row = await prisma.type.findFirst({ where, select: { slug: true } })
  } else if (field === "status") {
    row = await prisma.status.findFirst({ where, select: { slug: true } })
  } else {
    row = await prisma.language.findFirst({ where, select: { slug: true } })
  }

  if (!row) {
    throw new PromptDomainError("invalidTaxonomy", 400, { field })
  }

  // Stored representation in Prompt: type/status uppercase, language lowercase.
  return field === "language" ? row.slug.toLowerCase() : row.slug.toUpperCase()
}

export function collectCategoryIds(input: {
  categoryId?: string | null
  categoryIds?: string[]
}): string[] | undefined {
  if (input.categoryId === undefined && input.categoryIds === undefined) {
    return undefined
  }
  const ids = [...(input.categoryIds ?? [])]
  if (input.categoryId) ids.push(input.categoryId)
  return [...new Set(ids)]
}

type RelationInput = {
  categoryIds?: string[]
  tagIds?: string[]
  platformIds?: string[]
  modelHintIds?: string[]
  useCaseIds?: string[]
  clientProjectIds?: string[]
}

async function assertIdsExist(
  field: keyof RelationInput,
  ids: string[]
): Promise<void> {
  const unique = [...new Set(ids)]
  if (unique.length === 0) return

  let found = 0
  const where = { id: { in: unique } }

  switch (field) {
    case "categoryIds":
      found = (await prisma.category.findMany({ where, select: { id: true } })).length
      break
    case "tagIds":
      found = (await prisma.tag.findMany({ where, select: { id: true } })).length
      break
    case "platformIds":
      found = (await prisma.platform.findMany({ where, select: { id: true } })).length
      break
    case "modelHintIds":
      found = (await prisma.modelHint.findMany({ where, select: { id: true } })).length
      break
    case "useCaseIds":
      found = (await prisma.useCase.findMany({ where, select: { id: true } })).length
      break
    case "clientProjectIds":
      found = (await prisma.clientProject.findMany({ where, select: { id: true } })).length
      break
  }

  if (found !== unique.length) {
    throw new PromptDomainError("invalidTaxonomy", 400, { field })
  }
}

export async function validateRelationIds(input: RelationInput): Promise<void> {
  await assertIdsExist("categoryIds", input.categoryIds ?? [])
  await assertIdsExist("tagIds", input.tagIds ?? [])
  await assertIdsExist("platformIds", input.platformIds ?? [])
  await assertIdsExist("modelHintIds", input.modelHintIds ?? [])
  await assertIdsExist("useCaseIds", input.useCaseIds ?? [])
  await assertIdsExist("clientProjectIds", input.clientProjectIds ?? [])
}

export async function resolvePromptTaxonomies(input: {
  type?: string
  status?: string
  language?: string
}): Promise<{ type?: string; status?: string; language?: string }> {
  const resolved: { type?: string; status?: string; language?: string } = {}
  if (input.type !== undefined) {
    resolved.type = await resolveCatalogValue("type", input.type)
  }
  if (input.status !== undefined) {
    resolved.status = await resolveCatalogValue("status", input.status)
  }
  if (input.language !== undefined) {
    resolved.language = await resolveCatalogValue("language", input.language)
  }
  return resolved
}

export async function getTaxonomyCatalog(): Promise<{
  types: CatalogOption[]
  statuses: CatalogOption[]
  languages: CatalogOption[]
  categories: CatalogOption[]
  tags: CatalogOption[]
  platforms: CatalogOption[]
  modelHints: CatalogOption[]
  useCases: CatalogOption[]
  clientProjects: CatalogOption[]
}> {
  const [
    types,
    statuses,
    languages,
    categories,
    tags,
    platforms,
    modelHints,
    useCases,
    clientProjects,
  ] = await Promise.all([
    prisma.type.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.status.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.language.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.tag.findMany({ orderBy: { name: "asc" } }),
    prisma.platform.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.modelHint.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.useCase.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.clientProject.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
  ])

  return {
    types,
    statuses,
    languages,
    categories,
    tags,
    platforms,
    modelHints,
    useCases,
    clientProjects,
  }
}
