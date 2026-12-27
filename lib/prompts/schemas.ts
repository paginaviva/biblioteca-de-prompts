import { z } from "zod"

const catalogValue = z.string().trim().min(1).max(100)

const idArray = z.array(z.string().trim().min(1).max(100)).max(100)

const promptFields = {
  title: z.string().trim().min(1).max(300),
  description: z.string().max(5000).optional(),
  body: z.string().min(1).max(100000),
  prePrompt: z.string().max(100000).optional(),
  manualDeUso: z.string().max(100000).optional(),
  type: catalogValue,
  status: catalogValue,
  language: catalogValue,
  isFavorite: z.boolean(),
  isShared: z.boolean().optional(),
  version: z.number().int().min(1),
  changelog: z.string().max(10000).optional(),
  notes: z.string().max(10000).optional(),
  categoryId: z.string().trim().min(1).max(100).nullable().optional(),
  categoryIds: idArray.optional(),
  tagIds: idArray.optional(),
  platformIds: idArray.optional(),
  modelHintIds: idArray.optional(),
  useCaseIds: idArray.optional(),
  clientProjectIds: idArray.optional(),
}

export const promptFieldNames = Object.keys(promptFields) as Array<
  keyof typeof promptFields
>

// Fields that the API REST kept for backwards compatibility with import v1.0.
// MCP does not expose them: its contract is the approved field list.
const legacyPromptFields = {
  platform: z.string().max(100).optional(),
  modelHint: z.string().max(100).optional(),
  useCase: z.string().max(100).optional(),
  clientOrProject: z.string().max(100).optional(),
}

export const createPromptSchema = z.object({
  ...promptFields,
  status: catalogValue.default("DRAFT"),
  language: catalogValue.default("es"),
  isFavorite: z.boolean().default(false),
  version: z.number().int().min(1).default(1),
})

export const restCreatePromptSchema = createPromptSchema.extend(legacyPromptFields)

export const updatePromptSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  description: z.string().max(5000).optional(),
  body: z.string().min(1).max(100000).optional(),
  prePrompt: z.string().max(100000).optional(),
  manualDeUso: z.string().max(100000).optional(),
  type: catalogValue.optional(),
  status: catalogValue.optional(),
  language: catalogValue.optional(),
  isFavorite: z.boolean().optional(),
  isShared: z.boolean().optional(),
  version: z.number().int().min(1).optional(),
  changelog: z.string().max(10000).optional(),
  notes: z.string().max(10000).optional(),
  categoryId: z.string().trim().min(1).max(100).nullable().optional(),
  categoryIds: idArray.optional(),
  tagIds: idArray.optional(),
  platformIds: idArray.optional(),
  modelHintIds: idArray.optional(),
  useCaseIds: idArray.optional(),
  clientProjectIds: idArray.optional(),
})

export const restUpdatePromptSchema = updatePromptSchema.extend(legacyPromptFields)

export const mcpUpdatePromptSchema = updatePromptSchema.extend({
  id: z.string().trim().min(1).max(100),
  expectedVersion: z.number().int().min(1),
})

export const searchPromptsSchema = z.object({
  query: z.string().trim().max(200).optional(),
  type: catalogValue.optional(),
  status: catalogValue.optional(),
  language: catalogValue.optional(),
  categoryIds: idArray.optional(),
  tagIds: idArray.optional(),
  platformIds: idArray.optional(),
  modelHintIds: idArray.optional(),
  useCaseIds: idArray.optional(),
  clientProjectIds: idArray.optional(),
  isFavorite: z.boolean().optional(),
  isShared: z.boolean().optional(),
  limit: z.number().int().min(1).max(100).default(20),
  offset: z.number().int().min(0).default(0),
})

export const getPromptSchema = z.object({
  id: z.string().trim().min(1).max(100),
})

export const deletePromptSchema = z.object({
  id: z.string().trim().min(1).max(100),
})

export type CreatePromptInput = z.infer<typeof createPromptSchema>
export type UpdatePromptInput = z.infer<typeof updatePromptSchema>
export type SearchPromptsInput = z.infer<typeof searchPromptsSchema>
