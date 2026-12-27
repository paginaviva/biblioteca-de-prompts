/**
 * @jest-environment jsdom
 */

import fs from "fs"
import path from "path"

const webRoot = path.resolve(process.cwd(), "web-bprompts")
const html = fs.readFileSync(path.join(webRoot, "index.html"), "utf8")
const appScript = fs.readFileSync(path.join(webRoot, "js/app.js"), "utf8")
const catalogs: Record<string, unknown> = {
  "i18n/es.json": JSON.parse(fs.readFileSync(path.join(webRoot, "i18n/es.json"), "utf8")),
  "i18n/en.json": JSON.parse(fs.readFileSync(path.join(webRoot, "i18n/en.json"), "utf8")),
}

type FetchMock = jest.Mock<Promise<{ ok: boolean; json: () => Promise<unknown> }>, [string]>

function mountPage(initialLanguage?: "es" | "en"): FetchMock {
  window.localStorage.clear()
  if (initialLanguage) {
    window.localStorage.setItem("idioma-bprompts", initialLanguage)
  }

  const parsed = new DOMParser().parseFromString(html, "text/html")
  document.head.innerHTML = parsed.head.innerHTML
  document.body.innerHTML = parsed.body.innerHTML
  document.documentElement.lang = parsed.documentElement.lang

  const fetchMock: FetchMock = jest.fn((requestPath: string) => {
    const catalog = catalogs[requestPath]
    if (!catalog) {
      return Promise.resolve({ ok: false, json: () => Promise.resolve({}) })
    }
    return Promise.resolve({ ok: true, json: () => Promise.resolve(catalog) })
  })

  const runScript = new Function("window", "document", "fetch", "console", appScript)
  runScript(window, document, fetchMock, console)
  return fetchMock
}

async function flushTranslations() {
  await Promise.resolve()
  await Promise.resolve()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

function getToggle(): HTMLButtonElement {
  const toggle = document.getElementById("language-toggle")
  if (!toggle) {
    throw new Error("Language toggle not found")
  }
  return toggle as HTMLButtonElement
}

describe("Prompt Library website language toggle", () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.head.innerHTML = ""
    document.body.innerHTML = ""
    document.documentElement.lang = "es"
  })

  it("renders a flag button instead of the language select and keeps Spanish by default", async () => {
    // Arrange & Act
    mountPage()
    await flushTranslations()

    // Assert
    expect(document.getElementById("idioma")).toBeNull()
    const toggle = getToggle()
    expect(toggle.getAttribute("aria-label")).toBe("Cambiar a inglés")
    expect(toggle.getAttribute("title")).toBe("Cambiar a inglés")
    expect(document.getElementById("language-flag")?.getAttribute("src")).toBe("img/flag-en.svg")
    expect(document.documentElement.lang).toBe("es")
    expect(document.querySelector(".hero-titulo")?.textContent).toBe("Biblioteca de Prompts")
  })

  it("shows the approved badges and the secondary attribution to the original project", async () => {
    // Arrange & Act
    mountPage()
    await flushTranslations()

    // Assert
    const badgeSources = Array.from(document.querySelectorAll(".badges img")).map(
      (image) => image.getAttribute("src") || ""
    )
    expect(badgeSources).toHaveLength(7)
    expect(
      badgeSources.some((source) =>
        source.includes("img.shields.io/github/v/tag/paginaviva/prompt-library")
      )
    ).toBe(true)
    expect(badgeSources.some((source) => source.includes("license-MIT-green"))).toBe(true)
    expect(badgeSources.some((source) => source.includes("Next.js-14"))).toBe(true)
    expect(badgeSources.some((source) => source.includes("React-18"))).toBe(true)
    expect(badgeSources.some((source) => source.includes("TypeScript-5"))).toBe(true)
    expect(badgeSources.some((source) => source.includes("Prisma-5"))).toBe(true)
    expect(badgeSources.some((source) => source.includes("Node.js-20"))).toBe(true)

    const primaryLink = document.querySelector("#creditos .github-card a.boton")
    expect(primaryLink?.getAttribute("href")).toBe("https://github.com/paginaviva/prompt-library")
    const credit = document.querySelector(".github-credit")
    expect(credit?.textContent).toContain("Clon del proyecto original:")
    expect(credit?.textContent).toContain("YellowBerry007/prompt-database")
    expect(credit?.querySelector("a")?.getAttribute("href")).toBe(
      "https://github.com/YellowBerry007/prompt-database"
    )
  })

  it("switches directly to English, updates accessible labels and persists the preference", async () => {
    // Arrange
    mountPage()
    await flushTranslations()

    // Act
    getToggle().click()
    await flushTranslations()

    // Assert
    expect(document.documentElement.lang).toBe("en")
    expect(document.querySelector(".hero-titulo")?.textContent).toBe("Prompt Library")
    expect(document.title).toBe("Prompt Library — Manage and organise AI prompts")
    expect(getToggle().getAttribute("aria-label")).toBe("Switch to Spanish")
    expect(getToggle().getAttribute("title")).toBe("Switch to Spanish")
    expect(document.getElementById("language-flag")?.getAttribute("src")).toBe("img/flag-es.svg")
    expect(window.localStorage.getItem("idioma-bprompts")).toBe("en")
    expect(document.querySelector(".github-credit")?.textContent).toContain(
      "Clone of the original project:"
    )
  })

  it("restores the stored English preference on load", async () => {
    // Arrange & Act
    mountPage("en")
    await flushTranslations()

    // Assert
    expect(document.documentElement.lang).toBe("en")
    expect(getToggle().getAttribute("aria-label")).toBe("Switch to Spanish")
    expect(document.querySelector(".hero-titulo")?.textContent).toBe("Prompt Library")
  })
})
