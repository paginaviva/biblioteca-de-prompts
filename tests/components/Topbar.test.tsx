/**
 * @jest-environment jsdom
 */

import { render, screen } from "@testing-library/react"
import { NextIntlClientProvider } from "next-intl"
import { Topbar } from "@/components/layout/Topbar"
import { UIContextProvider } from "@/contexts/UIContext"
import { ViewModeProvider } from "@/contexts/ViewModeContext"
import type { ViewMode } from "@/lib/view-mode"
import messages from "../../messages/en-GB.json"

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }),
  usePathname: () => "/prompts",
  useSearchParams: () => new URLSearchParams(),
}))

jest.mock("next-auth/react", () => ({
  useSession: () => ({
    data: { user: { name: "Test User" } },
    status: "authenticated",
  }),
  signOut: jest.fn(),
}))

function renderTopbar(viewMode: ViewMode) {
  return render(
    <NextIntlClientProvider locale="en-GB" messages={messages}>
      <UIContextProvider>
        <ViewModeProvider initialViewMode={viewMode}>
          <Topbar />
        </ViewModeProvider>
      </UIContextProvider>
    </NextIntlClientProvider>,
  )
}

describe("Topbar filters in Most Used mode", () => {
  it("keeps filters and favorites switch enabled in cards mode", () => {
    // Arrange & Act
    renderTopbar("cards")

    // Assert
    expect(screen.getByRole("button", { name: "Hide filters" })).toBeEnabled()
    expect(screen.getByText("Show favorites only")).toBeInTheDocument()
  })

  it("disables the filter button and hides the favorites switch in Most Used mode", () => {
    // Arrange & Act
    renderTopbar("most-used")

    // Assert
    expect(screen.getByRole("button", { name: "Hide filters" })).toBeDisabled()
    expect(screen.queryByText("Show favorites only")).not.toBeInTheDocument()
    expect(screen.getByPlaceholderText("Search prompts...")).toBeInTheDocument()
  })
})
