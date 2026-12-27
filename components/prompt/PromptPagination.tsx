"use client"

import { useTranslations } from "next-intl"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"

interface PromptPaginationProps {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
}

export function PromptPagination({
  page,
  totalPages,
  onPageChange,
}: PromptPaginationProps) {
  const t = useTranslations("Pagination")
  const pages = Array.from({ length: totalPages }, (_, index) => index + 1)

  return (
    <nav
      aria-label={t("pageInfo", { current: page, total: totalPages })}
      className="flex flex-wrap items-center justify-center gap-2 pt-6"
    >
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        aria-label={t("previous")}
        className="h-8 w-8 p-0"
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      {pages.map((pageNumber) => (
        <Button
          key={pageNumber}
          type="button"
          variant={pageNumber === page ? "default" : "outline"}
          size="sm"
          onClick={() => onPageChange(pageNumber)}
          aria-label={t("pageNumber", { page: pageNumber })}
          aria-current={pageNumber === page ? "page" : undefined}
          className="h-8 w-8 p-0"
        >
          {pageNumber}
        </Button>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages}
        aria-label={t("next")}
        className="h-8 w-8 p-0"
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
      <span className="text-sm text-muted-foreground">
        {t("pageInfo", { current: page, total: totalPages })}
      </span>
    </nav>
  )
}
