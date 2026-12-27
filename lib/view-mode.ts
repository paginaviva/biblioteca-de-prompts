export const VIEW_MODES = ["cards", "list", "most-used"] as const

export type ViewMode = (typeof VIEW_MODES)[number]

export const DEFAULT_VIEW_MODE: ViewMode = "cards"

// Accepts only the supported view mode values and falls back to cards for
// legacy or invalid stored values.
export function parseViewMode(value: unknown): ViewMode {
  return typeof value === "string" && (VIEW_MODES as readonly string[]).includes(value)
    ? (value as ViewMode)
    : DEFAULT_VIEW_MODE
}
