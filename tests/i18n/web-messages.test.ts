import fs from "fs"
import path from "path"
import messagesEn from "../../web-bprompts/i18n/en.json"
import messagesEs from "../../web-bprompts/i18n/es.json"

type JsonValue = string | JsonValue[] | { [key: string]: JsonValue }

function isObject(value: JsonValue): value is { [key: string]: JsonValue } {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function collectLeafKeys(value: JsonValue, prefix = ""): string[] {
  if (typeof value === "string") {
    return prefix ? [prefix] : []
  }

  if (Array.isArray(value)) {
    return value.flatMap((item, index) =>
      collectLeafKeys(item, prefix ? `${prefix}.${index}` : `${index}`)
    )
  }

  if (isObject(value)) {
    return Object.keys(value).flatMap((key) =>
      collectLeafKeys(value[key], prefix ? `${prefix}.${key}` : key)
    )
  }

  return []
}

function findEmptyValues(value: JsonValue, prefix = ""): string[] {
  if (typeof value === "string") {
    return value.trim() === "" && prefix ? [prefix] : []
  }

  if (Array.isArray(value)) {
    return value.flatMap((item, index) =>
      findEmptyValues(item, prefix ? `${prefix}.${index}` : `${index}`)
    )
  }

  if (isObject(value)) {
    return Object.keys(value).flatMap((key) =>
      findEmptyValues(value[key], prefix ? `${prefix}.${key}` : key)
    )
  }

  return []
}

describe("website i18n catalog parity", () => {
  it("has the same message key tree in English and Spanish", () => {
    // Arrange
    const enTree = messagesEn as unknown as JsonValue
    const esTree = messagesEs as unknown as JsonValue
    const enKeys = collectLeafKeys(enTree).sort()
    const esKeys = collectLeafKeys(esTree).sort()

    // Act
    const onlyInEnglish = enKeys.filter((key) => !esKeys.includes(key))
    const onlyInSpanish = esKeys.filter((key) => !enKeys.includes(key))

    // Assert
    expect({ onlyInEnglish, onlyInSpanish }).toEqual({
      onlyInEnglish: [],
      onlyInSpanish: [],
    })
  })

  it("has no empty values in either language", () => {
    // Arrange & Act
    const emptyEnglish = findEmptyValues(messagesEn as unknown as JsonValue)
    const emptySpanish = findEmptyValues(messagesEs as unknown as JsonValue)

    // Assert
    expect(emptyEnglish).toEqual([])
    expect(emptySpanish).toEqual([])
  })

  it("defines the language labels, catalog sections and local flag assets", () => {
    // Arrange
    const webRoot = path.resolve(process.cwd(), "web-bprompts")

    // Assert
    expect(messagesEs.language.switchTarget).toBe("Cambiar a inglés")
    expect(messagesEn.language.switchTarget).toBe("Switch to Spanish")
    expect(messagesEs.language.spanish).toBe("Español")
    expect(messagesEs.language.english).toBe("English")
    expect(messagesEn.language.spanish).toBe("Spanish")
    expect(messagesEn.language.english).toBe("English")
    expect(messagesEs.credits.originPrefix).toBe("Proyecto basado en ")
    expect(messagesEn.credits.originPrefix).toBe("Based on ")
    expect(messagesEs.footer.authorityPrefix).toBe(
      "El código original conserva los derechos de su autor, "
    )
    expect(messagesEn.footer.authorityPrefix).toBe(
      "Berry @ Yellowgrape retains the rights to the "
    )
    expect(messagesEn.footer.authorityLink).toBe("original code")
    expect(fs.existsSync(path.join(webRoot, "img/flag-en.svg"))).toBe(true)
    expect(fs.existsSync(path.join(webRoot, "img/flag-es.svg"))).toBe(true)
  })
})
