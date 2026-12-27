"use client"

import { useTranslations } from "next-intl"
import { Star } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface FavoriteStarButtonProps {
  isFavorite: boolean
  onToggle: () => void
}

export function FavoriteStarButton({ isFavorite, onToggle }: FavoriteStarButtonProps) {
  const t = useTranslations("PromptList")

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={onToggle}
      aria-label={isFavorite ? t("removeFromFavorites") : t("addToFavorites")}
      aria-pressed={isFavorite}
      className="h-8 w-8 shrink-0 p-0"
    >
      <Star
        className={cn(
          "h-4 w-4",
          isFavorite ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground",
        )}
      />
    </Button>
  )
}
