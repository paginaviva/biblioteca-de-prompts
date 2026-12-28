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

function getLanguageButton(language: "es" | "en"): HTMLButtonElement {
  const button = document.querySelector(`.idioma-opcion[data-lang="${language}"]`)
  if (!button) {
    throw new Error(`Language button not found: ${language}`)
  }
  return button as HTMLButtonElement
}

describe("Prompt Library website language selector", () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.head.innerHTML = ""
    document.body.innerHTML = ""
    document.documentElement.lang = "es"
  })

  it("renders the flag selector with Spanish active by default", async () => {
    // Arrange & Act
    mountPage()
    await flushTranslations()

    // Assert
    expect(document.getElementById("language-toggle")).toBeNull()
    const spanishButton = getLanguageButton("es")
    const englishButton = getLanguageButton("en")
    expect(spanishButton.getAttribute("aria-current")).toBe("true")
    expect(spanishButton.getAttribute("aria-label")).toBe("Español")
    expect(spanishButton.querySelector("img")?.getAttribute("src")).toBe("img/flag-es.svg")
    expect(englishButton.hasAttribute("aria-current")).toBe(false)
    expect(englishButton.getAttribute("aria-label")).toBe("Cambiar a inglés")
    expect(englishButton.querySelector("img")?.getAttribute("src")).toBe("img/flag-en.svg")
    expect(document.documentElement.lang).toBe("es")
    expect(document.querySelector(".hero-titulo")?.textContent).toBe("Biblioteca de Prompts")
    expect(document.querySelector('meta[property="og:locale"]')?.getAttribute("content")).toBe(
      "es_ES"
    )
  })

  it("shows the two project badges in the hero and five technical badges in requirements", async () => {
    // Arrange & Act
    mountPage()
    await flushTranslations()

    // Assert
    const heroBadges = Array.from(document.querySelectorAll(".hero-insignias img")).map(
      (image) => image.getAttribute("src") || ""
    )
    const technicalBadges = Array.from(document.querySelectorAll(".insignias-tecnicas img")).map(
      (image) => image.getAttribute("src") || ""
    )
    expect(heroBadges).toHaveLength(2)
    expect(
      heroBadges.some((source) =>
        source.includes("img.shields.io/github/v/tag/paginaviva/prompt-library")
      )
    ).toBe(true)
    expect(heroBadges.some((source) => source.includes("license-MIT-green"))).toBe(true)
    expect(technicalBadges).toHaveLength(5)
    expect(technicalBadges.some((source) => source.includes("Next.js-14"))).toBe(true)
    expect(technicalBadges.some((source) => source.includes("React-18"))).toBe(true)
    expect(technicalBadges.some((source) => source.includes("TypeScript-5"))).toBe(true)
    expect(technicalBadges.some((source) => source.includes("Prisma-5"))).toBe(true)
    expect(technicalBadges.some((source) => source.includes("Node.js-20"))).toBe(true)

    const primaryLink = document.querySelector("#creditos .github-card a.boton")
    expect(primaryLink?.getAttribute("href")).toBe("https://github.com/paginaviva/prompt-library")
    const signature = document.querySelector(".credito-firma")
    expect(signature?.textContent).toContain("desarrollo de")
    expect(signature?.querySelector("a")?.getAttribute("href")).toBe("https://paginaviva.net/")
    const credit = document.querySelector(".github-credit")
    expect(credit?.textContent).toContain("Proyecto basado en")
    expect(credit?.textContent).toContain("YellowBerry007/prompt-database")
    expect(credit?.querySelector("a")?.getAttribute("href")).toBe(
      "https://github.com/YellowBerry007/prompt-database"
    )
  })

  it("switches directly to English, updates labels, links and metadata and persists the preference", async () => {
    // Arrange
    mountPage()
    await flushTranslations()

    // Act
    getLanguageButton("en").click()
    await flushTranslations()

    // Assert
    expect(document.documentElement.lang).toBe("en-GB")
    expect(document.querySelector(".hero-titulo")?.textContent).toBe("Prompt Library")
    expect(document.title).toBe("Prompt Library – Open-source software by PáginaVIVA")
    expect(document.querySelector('meta[name="description"]')?.getAttribute("content")).toContain(
      "Save, organise and reuse your AI prompts"
    )
    const englishButton = getLanguageButton("en")
    const spanishButton = getLanguageButton("es")
    expect(englishButton.getAttribute("aria-current")).toBe("true")
    expect(englishButton.getAttribute("aria-label")).toBe("English")
    expect(spanishButton.getAttribute("aria-label")).toBe("Switch to Spanish")
    expect(englishButton.querySelector("img")?.getAttribute("src")).toBe("img/flag-en.svg")
    expect(spanishButton.querySelector("img")?.getAttribute("src")).toBe("img/flag-es.svg")
    expect(
      document.querySelector('[data-link="userManual"]')?.getAttribute("href")
    ).toContain("manual-de-usuario-en.md")
    expect(
      document.querySelector(".galeria-disparador")?.getAttribute("aria-label")
    ).toBe("Enlarge screenshot – Find a prompt")
    expect(document.querySelector('meta[property="og:locale"]')?.getAttribute("content")).toBe(
      "en_GB"
    )
    expect(window.localStorage.getItem("idioma-bprompts")).toBe("en")
  })

  it("restores the stored English preference on load", async () => {
    // Arrange & Act
    mountPage("en")
    await flushTranslations()

    // Assert
    expect(document.documentElement.lang).toBe("en-GB")
    expect(getLanguageButton("en").getAttribute("aria-current")).toBe("true")
    expect(getLanguageButton("en").getAttribute("aria-label")).toBe("English")
    expect(getLanguageButton("es").getAttribute("aria-label")).toBe("Switch to Spanish")
    expect(document.querySelector(".hero-titulo")?.textContent).toBe("Prompt Library")
    expect(
      document.querySelector('[data-link="devManual"]')?.getAttribute("href")
    ).toContain("manual-del-desarrollador-en.md")
  })
})
