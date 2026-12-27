import { Prisma } from "@prisma/client"
import { PROMPT_INCLUDES } from "@/lib/prisma"

export type PromptWithRelations = Prisma.PromptGetPayload<{
  include: typeof PROMPT_INCLUDES
}>

function taxonomyNames(
  rows: Array<{ [key: string]: unknown }>,
  key: string
): Array<{ id: string; name: string; slug: string }> {
  return rows.map((row) => {
    const item = row[key] as { id: string; name: string; slug: string }
    return { id: item.id, name: item.name, slug: item.slug }
  })
}

export function serializePromptSummary(
  prompt: PromptWithRelations,
  currentUserId: string
) {
  return {
    id: prompt.id,
    title: prompt.title,
    description: prompt.description,
    type: prompt.type,
    status: prompt.status,
    language: prompt.language,
    isFavorite: prompt.isFavorite,
    isShared: prompt.isShared,
    version: prompt.version,
    usageCount: prompt.usageCount,
    lastUsedAt: prompt.lastUsedAt,
    createdAt: prompt.createdAt,
    updatedAt: prompt.updatedAt,
    readOnly: prompt.userId !== currentUserId,
    categories: taxonomyNames(prompt.categories, "category"),
    tags: taxonomyNames(prompt.tags, "tag"),
    platforms: taxonomyNames(prompt.platforms, "platform"),
    modelHints: taxonomyNames(prompt.modelHints, "modelHint"),
    useCases: taxonomyNames(prompt.useCases, "useCase"),
    clientProjects: taxonomyNames(prompt.clientProjects, "clientProject"),
  }
}

export function serializePromptDetail(
  prompt: PromptWithRelations,
  currentUserId: string
) {
  return {
    id: prompt.id,
    title: prompt.title,
    description: prompt.description,
    body: prompt.body,
    prePrompt: prompt.prePrompt,
    manualDeUso: prompt.manualDeUso,
    type: prompt.type,
    status: prompt.status,
    language: prompt.language,
    platform: prompt.platform,
    modelHint: prompt.modelHint,
    useCase: prompt.useCase,
    clientOrProject: prompt.clientOrProject,
    isFavorite: prompt.isFavorite,
    isShared: prompt.isShared,
    version: prompt.version,
    changelog: prompt.changelog,
    notes: prompt.notes,
    usageCount: prompt.usageCount,
    lastUsedAt: prompt.lastUsedAt,
    createdAt: prompt.createdAt,
    updatedAt: prompt.updatedAt,
    readOnly: prompt.userId !== currentUserId,
    categories: taxonomyNames(prompt.categories, "category"),
    tags: taxonomyNames(prompt.tags, "tag"),
    platforms: taxonomyNames(prompt.platforms, "platform"),
    modelHints: taxonomyNames(prompt.modelHints, "modelHint"),
    useCases: taxonomyNames(prompt.useCases, "useCase"),
    clientProjects: taxonomyNames(prompt.clientProjects, "clientProject"),
  }
}
