"use client"

import { useTranslations } from "next-intl"
import { useViewMode } from "@/contexts/ViewModeContext"
import type { ViewMode } from "@/lib/view-mode"

const TITLE_KEYS: Record<ViewMode, string> = {
  cards: "titleCards",
  list: "titleList",
  "most-used": "titleMostUsed",
}

export function PromptPageTitle() {
  const { viewMode } = useViewMode()
  const t = useTranslations("PromptsPage")

  return (
    <h1 className="text-4xl font-bold bg-gradient-to-r from-[var(--accent-color)] to-pink-500 bg-clip-text text-transparent">
      {t(TITLE_KEYS[viewMode])}
    </h1>
  )
}
