/**
 * @jest-environment jsdom
 */

import fs from "fs"
import path from "path"
import messagesEs from "../../web-bprompts/i18n/es.json"
import messagesEn from "../../web-bprompts/i18n/en.json"

const repoRoot = process.cwd()
const webRoot = path.join(repoRoot, "web-bprompts")
const html = fs.readFileSync(path.join(webRoot, "index.html"), "utf8")

interface ScreenshotDefinition {
  file: string
  key: string
  es: string
  en: string
}

const screenshots: ScreenshotDefinition[] = [
  {
    file: "pantalla-principal.webp",
    key: "principal",
    es: "Listado de prompts con búsqueda y filtros",
    en: "Prompt list with search and filters",
  },
  {
    file: "pantalla-formulario.webp",
    key: "formulario",
    es: "Formulario de creación y edición de un prompt",
    en: "Prompt creation and editing form",
  },
  {
    file: "pantalla-detalle.webp",
    key: "detalle",
    es: "Detalle de un prompt con botón de copiar",
    en: "Prompt detail with copy button",
  },
  {
    file: "pantalla-categorias.webp",
    key: "categorias",
    es: "Gestión de categorías jerárquicas",
    en: "Hierarchical category management",
  },
  {
    file: "pantalla-etiquetas.webp",
    key: "etiquetas",
    es: "Gestión de etiquetas",
    en: "Tag management",
  },
  {
    file: "pantalla-perfil.webp",
    key: "perfil",
    es: "Perfil de usuario con pestañas",
    en: "User profile with tabs",
  },
  {
    file: "pantalla-administracion.webp",
    key: "administracion",
    es: "Gestión de usuarios para administradores",
    en: "User management for administrators",
  },
  {
    file: "pantalla-idiomas.webp",
    key: "idiomas",
    es: "Selector de idioma de la interfaz",
    en: "Interface language selector",
  },
]

function getGalleryImages(): HTMLImageElement[] {
  const document = new DOMParser().parseFromString(html, "text/html")
  return Array.from(document.querySelectorAll("#galeria-capturas img.galeria-captura"))
}

function readWebpSize(buffer: Buffer): { width: number; height: number } | null {
  if (buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WEBP") {
    return null
  }

  const chunk = buffer.toString("ascii", 12, 16)
  if (chunk === "VP8 ") {
    return {
      width: buffer.readUInt16LE(26) & 0x3fff,
      height: buffer.readUInt16LE(28) & 0x3fff,
    }
  }

  if (chunk === "VP8X") {
    return {
      width: 1 + buffer.readUIntLE(24, 3),
      height: 1 + buffer.readUIntLE(27, 3),
    }
  }

  return null
}

describe("website screenshots gallery", () => {
  it("renders the eight screenshots with local WebP sources and Spanish default alt text", () => {
    const images = getGalleryImages()

    expect(images).toHaveLength(8)
    expect(
      images.map((image) => ({
        src: image.getAttribute("src"),
        alt: image.getAttribute("alt"),
        key: image.getAttribute("data-i18n-alt"),
      }))
    ).toEqual(
      screenshots.map((screenshot) => ({
        src: `screenshots/${screenshot.file}`,
        alt: screenshot.es,
        key: `screenshots.items.${screenshot.key}`,
      }))
    )
  })

  it("keeps the approved Spanish and English alternative texts in both catalogs", () => {
    for (const screenshot of screenshots) {
      expect(messagesEs.screenshots.items[screenshot.key as keyof typeof messagesEs.screenshots.items]).toBe(
        screenshot.es
      )
      expect(messagesEn.screenshots.items[screenshot.key as keyof typeof messagesEn.screenshots.items]).toBe(
        screenshot.en
      )
    }
  })

  it("does not keep the previous pending state", () => {
    expect(html).not.toContain("galeria-pendiente")
    expect(messagesEs.screenshots).not.toHaveProperty("pending")
    expect(messagesEn.screenshots).not.toHaveProperty("pending")
  })

  it("has WebP copies in both locations with width of at least 1200 pixels", () => {
    for (const screenshot of screenshots) {
      const rootFile = path.join(repoRoot, "screenshots", screenshot.file)
      const webFile = path.join(webRoot, "screenshots", screenshot.file)

      expect(fs.existsSync(rootFile)).toBe(true)
      expect(fs.existsSync(webFile)).toBe(true)

      const rootBuffer = fs.readFileSync(rootFile)
      const webBuffer = fs.readFileSync(webFile)
      expect(rootBuffer.equals(webBuffer)).toBe(true)

      const size = readWebpSize(rootBuffer)
      expect(size).not.toBeNull()
      expect(size?.width).toBeGreaterThanOrEqual(1200)
      expect(size?.height).toBeGreaterThan(0)
    }
  })
})
