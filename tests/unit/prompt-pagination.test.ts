/**
 * @jest-environment node
 */

import {
  clampPage,
  DEFAULT_PAGE_SIZE,
  getTotalPages,
  isPageSize,
  PAGE_SIZE_OPTIONS,
  paginateItems,
} from "../../lib/prompt-pagination"
import { compareMostUsedPrompts } from "../../lib/prompt-order"

describe("prompt pagination helpers", () => {
  it("exposes the five allowed page sizes and default 20", () => {
    expect([...PAGE_SIZE_OPTIONS]).toEqual([10, 20, 30, 40, 50])
    expect(DEFAULT_PAGE_SIZE).toBe(20)
  })

  it("validates page sizes", () => {
    expect(isPageSize(10)).toBe(true)
    expect(isPageSize(50)).toBe(true)
    expect(isPageSize(25)).toBe(false)
    expect(isPageSize("20")).toBe(false)
  })

  it("computes total pages with a minimum of 1", () => {
    expect(getTotalPages(25, 10)).toBe(3)
    expect(getTotalPages(20, 10)).toBe(2)
    expect(getTotalPages(0, 10)).toBe(1)
    expect(getTotalPages(5, 0)).toBe(1)
  })

  it("clamps page numbers into the valid range", () => {
    expect(clampPage(2, 3)).toBe(2)
    expect(clampPage(0, 3)).toBe(1)
    expect(clampPage(-4, 3)).toBe(1)
    expect(clampPage(8, 3)).toBe(3)
    expect(clampPage(Number.NaN, 3)).toBe(1)
  })

  it("slices items for the requested page and clamps an empty page", () => {
    // Arrange
    const items = Array.from({ length: 25 }, (_, index) => index + 1)

    // Act
    const secondPage = paginateItems(items, 2, 10)
    const outOfRange = paginateItems(items, 9, 10)
    const fallbackSize = paginateItems(items.slice(0, 3), 1, 0)

    // Assert
    expect(secondPage).toEqual({
      items: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
      page: 2,
      totalPages: 3,
    })
    expect(outOfRange.page).toBe(3)
    expect(outOfRange.items).toHaveLength(5)
    expect(fallbackSize.totalPages).toBe(1)
    expect(fallbackSize.items).toEqual([1, 2, 3])
  })
})

describe("most used ordering", () => {
  it("sorts by usage descending and ties alphabetically ignoring case", () => {
    // Arrange
    const prompts = [
      { title: "beta", usageCount: 2 },
      { title: "alpha", usageCount: 2 },
      { title: "Gamma", usageCount: 5 },
      { title: "delta", usageCount: 1 },
    ]

    // Act
    const sorted = [...prompts].sort(compareMostUsedPrompts)

    // Assert
    expect(sorted.map((prompt) => prompt.title)).toEqual([
      "Gamma",
      "alpha",
      "beta",
      "delta",
    ])
  })
})
