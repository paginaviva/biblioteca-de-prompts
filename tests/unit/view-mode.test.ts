/**
 * @jest-environment node
 */

import { DEFAULT_VIEW_MODE, parseViewMode, VIEW_MODES } from "../../lib/view-mode"

describe("view mode helpers", () => {
  it("exposes the three supported modes and defaults to cards", () => {
    // Arrange & Act
    const modes = [...VIEW_MODES]

    // Assert
    expect(modes).toEqual(["cards", "list", "most-used"])
    expect(DEFAULT_VIEW_MODE).toBe("cards")
  })

  it("parses supported values", () => {
    expect(parseViewMode("cards")).toBe("cards")
    expect(parseViewMode("list")).toBe("list")
    expect(parseViewMode("most-used")).toBe("most-used")
  })

  it("falls back to cards for invalid or missing values", () => {
    expect(parseViewMode("grid")).toBe("cards")
    expect(parseViewMode(null)).toBe("cards")
    expect(parseViewMode(undefined)).toBe("cards")
    expect(parseViewMode(42)).toBe("cards")
  })
})
