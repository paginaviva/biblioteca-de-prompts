/**
 * @jest-environment jsdom
 */

import { render, screen } from "@testing-library/react"
import { NextIntlClientProvider } from "next-intl"
import { PromptPageTitle } from "@/components/prompt/PromptPageTitle"
import { ViewModeProvider } from "@/contexts/ViewModeContext"
import type { ViewMode } from "@/lib/view-mode"
import messagesEnGB from "../../messages/en-GB.json"
import messagesEsES from "../../messages/es-ES.json"

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn() }),
}))

function renderTitle(locale: "en-GB" | "es-ES", viewMode: ViewMode) {
  const messages = locale === "en-GB" ? messagesEnGB : messagesEsES
  return render(
    <NextIntlClientProvider locale={locale} messages={messages}>
      <ViewModeProvider initialViewMode={viewMode}>
        <PromptPageTitle />
      </ViewModeProvider>
    </NextIntlClientProvider>,
  )
}

describe("PromptPageTitle", () => {
  it.each([
    ["cards", "Prompt Cards"],
    ["list", "Prompt List"],
    ["most-used", "Most Used"],
  ] as const)("renders the en-GB title for %s mode", (viewMode, expected) => {
    // Arrange & Act
    renderTitle("en-GB", viewMode)

    // Assert
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(expected)
  })

  it.each([
    ["cards", "Tarjetas de Prompts"],
    ["list", "Lista de Prompts"],
    ["most-used", "Más usados"],
  ] as const)("renders the es-ES title for %s mode", (viewMode, expected) => {
    // Arrange & Act
    renderTitle("es-ES", viewMode)

    // Assert
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(expected)
  })
})
