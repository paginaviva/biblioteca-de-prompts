import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NextIntlClientProvider } from "next-intl"
import { PromptList } from "@/components/prompt/PromptList"
import { ViewModeProvider } from "@/contexts/ViewModeContext"
import type { ViewMode } from "@/lib/view-mode"
import messages from "../../messages/en-GB.json"

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn() }),
}))

const mockPrompts = [
  {
    id: "1",
    title: "Test Prompt 1",
    description: "Test description",
    platform: "CURSOR",
    status: "PRODUCTION",
    isFavorite: true,
    lastUsedAt: new Date().toISOString(),
    usageCount: 5,
    category: { name: "Coding" },
    tags: [{ tag: { name: "refactoring" } }],
    platforms: [{ platform: { name: "CURSOR" } }],
    categories: [{ category: { name: "Coding" } }],
    clientProjects: [],
    user: { name: "Test User", email: "test@example.com" },
    body: "Test prompt body",
  },
  {
    id: "2",
    title: "Test Prompt 2",
    description: null,
    platform: "CHATGPT",
    status: "DRAFT",
    isFavorite: false,
    lastUsedAt: null,
    usageCount: 0,
    category: null,
    tags: [],
    platforms: [],
    categories: [],
    clientProjects: [],
    user: null,
    body: "Test prompt body 2",
  },
]

function buildManyPrompts(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    ...mockPrompts[0],
    id: `prompt-${index + 1}`,
    title: `Prompt ${String(index + 1).padStart(2, "0")}`,
  }))
}

function buildTree(ui: React.ReactElement, viewMode: ViewMode = "cards") {
  return (
    <NextIntlClientProvider locale="en-GB" messages={messages}>
      <ViewModeProvider initialViewMode={viewMode}>
        {ui}
      </ViewModeProvider>
    </NextIntlClientProvider>
  )
}

function renderWithViewModeProvider(ui: React.ReactElement, viewMode: ViewMode = "cards") {
  return render(buildTree(ui, viewMode))
}

describe("PromptList", () => {
  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true } as Response) as typeof fetch
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it("renders prompts", () => {
    renderWithViewModeProvider(<PromptList prompts={mockPrompts} />)

    expect(screen.getByText("Test Prompt 1")).toBeInTheDocument()
    expect(screen.getByText("Test Prompt 2")).toBeInTheDocument()
  })

  it("renders empty state when no prompts", () => {
    renderWithViewModeProvider(<PromptList prompts={[]} />)

    expect(screen.getByText("No prompts found.")).toBeInTheDocument()
  })

  it("displays prompt metadata", () => {
    renderWithViewModeProvider(<PromptList prompts={[mockPrompts[0]]} />)

    expect(screen.getByText("CURSOR")).toBeInTheDocument()
    expect(screen.getByText("PRODUCTION")).toBeInTheDocument()
    expect(screen.getByText("Coding")).toBeInTheDocument()
    expect(screen.getByText("refactoring")).toBeInTheDocument()
  })

  it("renders the unified Edit column without a favorites column in list mode", () => {
    // Arrange & Act
    renderWithViewModeProvider(<PromptList prompts={[mockPrompts[0]]} />, "list")

    // Assert — no favorites column header; one Edit header; copy before edit.
    expect(screen.queryByRole("columnheader", { name: "★" })).not.toBeInTheDocument()
    expect(screen.getByRole("columnheader", { name: "Edit" })).toBeInTheDocument()
    const row = screen.getAllByRole("row")[1]
    const buttonLabels = within(row)
      .getAllByRole("button")
      .map((button) => button.getAttribute("aria-label"))
    expect(buttonLabels).toContain("Copy")
    expect(buttonLabels).toContain("Edit")
    expect(buttonLabels.indexOf("Copy")).toBeLessThan(buttonLabels.indexOf("Edit"))
  })

  it("keeps the static favorite indicator in cards mode without a toggle button", () => {
    // Arrange & Act
    renderWithViewModeProvider(<PromptList prompts={[mockPrompts[0]]} />, "cards")

    // Assert
    expect(
      screen.queryByRole("button", { name: "Remove from favorites" }),
    ).not.toBeInTheDocument()
    expect(screen.getByText("Test Prompt 1")).toBeInTheDocument()
  })

  it("toggles a non-favorite prompt from list mode without changing its title", async () => {
    // Arrange
    const user = userEvent.setup()
    renderWithViewModeProvider(<PromptList prompts={[mockPrompts[1]]} />, "list")
    const addButton = screen.getByRole("button", { name: "Add to favorites" })
    expect(addButton).toHaveAttribute("aria-pressed", "false")

    // Act
    await user.click(addButton)

    // Assert
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith("/api/prompts/2/favorite", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isFavorite: true }),
      })
    })
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Remove from favorites" })).toHaveAttribute(
        "aria-pressed",
        "true",
      )
    })
    expect(screen.getByText("Test Prompt 2")).toBeInTheDocument()
  })

  it("reverts the favorite state when the favorite request fails", async () => {
    // Arrange
    const user = userEvent.setup()
    global.fetch = jest.fn().mockResolvedValue({ ok: false } as Response) as typeof fetch
    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {})
    renderWithViewModeProvider(<PromptList prompts={[mockPrompts[1]]} />, "list")

    // Act
    await user.click(screen.getByRole("button", { name: "Add to favorites" }))

    // Assert
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Add to favorites" })).toHaveAttribute(
        "aria-pressed",
        "false",
      )
    })
    expect(consoleSpy).toHaveBeenCalled()
  })

  it("paginates in list mode, navigates pages and shows current and total", async () => {
    // Arrange
    const user = userEvent.setup()
    const prompts = buildManyPrompts(25)
    renderWithViewModeProvider(
      <PromptList prompts={prompts} pageSize={10} resetKey="filters-a" />,
      "list",
    )

    // Assert initial page
    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument()
    expect(screen.getByText("Prompt 01")).toBeInTheDocument()
    expect(screen.queryByText("Prompt 11")).not.toBeInTheDocument()

    // Act — go to page 2 and then next page
    await user.click(screen.getByRole("button", { name: "Page 2" }))

    // Assert page 2
    expect(screen.getByText("Page 2 of 3")).toBeInTheDocument()
    expect(screen.getByText("Prompt 11")).toBeInTheDocument()
    expect(screen.queryByText("Prompt 01")).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Next page" }))
    expect(screen.getByText("Page 3 of 3")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled()

    // Act — previous page
    await user.click(screen.getByRole("button", { name: "Previous page" }))
    expect(screen.getByText("Page 2 of 3")).toBeInTheDocument()
  })

  it("resets to page 1 when the reset key changes", async () => {
    // Arrange
    const user = userEvent.setup()
    const prompts = buildManyPrompts(25)
    const view = renderWithViewModeProvider(
      <PromptList prompts={prompts} pageSize={10} resetKey="filters-a" />,
      "list",
    )
    await user.click(screen.getByRole("button", { name: "Page 2" }))
    expect(screen.getByText("Page 2 of 3")).toBeInTheDocument()

    // Act
    view.rerender(
      buildTree(
        <PromptList prompts={prompts} pageSize={10} resetKey="filters-b" />,
        "list",
      ),
    )

    // Assert
    await waitFor(() => {
      expect(screen.getByText("Page 1 of 3")).toBeInTheDocument()
    })
  })

  it("resets to page 1 when the page size changes", async () => {
    // Arrange
    const user = userEvent.setup()
    const prompts = buildManyPrompts(25)
    const view = renderWithViewModeProvider(
      <PromptList prompts={prompts} pageSize={10} resetKey="filters-a" />,
      "list",
    )
    await user.click(screen.getByRole("button", { name: "Page 2" }))
    expect(screen.getByText("Page 2 of 3")).toBeInTheDocument()

    // Act
    view.rerender(
      buildTree(
        <PromptList prompts={prompts} pageSize={20} resetKey="filters-a" />,
        "list",
      ),
    )

    // Assert
    await waitFor(() => {
      expect(screen.getByText("Page 1 of 2")).toBeInTheDocument()
    })
    expect(screen.getByText("Prompt 01")).toBeInTheDocument()
  })

  it("clamps an empty page when the prompt collection shrinks", async () => {
    // Arrange
    const user = userEvent.setup()
    const prompts = buildManyPrompts(25)
    const view = renderWithViewModeProvider(
      <PromptList prompts={prompts} pageSize={10} resetKey="filters-a" />,
      "most-used",
    )
    await user.click(screen.getByRole("button", { name: "Page 3" }))
    expect(screen.getByText("Page 3 of 3")).toBeInTheDocument()

    // Act — same resetKey, fewer prompts: the current page would be empty
    view.rerender(
      buildTree(
        <PromptList
          prompts={prompts.slice(0, 5)}
          pageSize={10}
          resetKey="filters-a"
        />,
        "most-used",
      ),
    )

    // Assert
    expect(screen.getByText("Page 1 of 1")).toBeInTheDocument()
    expect(screen.getByText("Prompt 01")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Page 1" })).toHaveAttribute(
      "aria-current",
      "page",
    )
  })

  it("uses the list layout and configured columns in Most Used mode", () => {
    // Arrange & Act
    renderWithViewModeProvider(
      <PromptList
        prompts={[{ ...mockPrompts[0], language: "es" }]}
        columns={{ visible: ["language"], order: ["language", "status"] }}
      />,
      "most-used",
    )

    // Assert
    expect(screen.getByRole("columnheader", { name: "Edit" })).toBeInTheDocument()
    expect(screen.getByRole("columnheader", { name: "Language" })).toBeInTheDocument()
    expect(screen.queryByRole("columnheader", { name: "Status" })).not.toBeInTheDocument()
  })
})
